import { BadRequestError } from '../../../lib/errors.js';

export interface DaySchedule {
  isOpen?: boolean;
  open?: string;
  close?: string;
  openTime?: string;
  closeTime?: string;
}

export type OpenHoursConfig = Record<string, DaySchedule | string | unknown>;

export interface OperatingHoursStatus {
  isOpen: boolean;
  reason?: string;
  timezone: string;
  currentDay: string;
  currentTime: string;
  scheduleToday?: string;
}

const DAYS_OF_WEEK = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export class TenantOperatingHoursEvaluator {
  /**
   * Evaluates whether the tenant is currently open for business.
   * Accurately supports night shifts crossing midnight (e.g. 18:00 to 02:00 next day).
   */
  public static evaluate(
    openHoursJson: unknown,
    referenceDate: Date = new Date(),
    defaultTimezone = 'America/Sao_Paulo',
  ): OperatingHoursStatus {
    const config = (
      openHoursJson && typeof openHoursJson === 'object' ? openHoursJson : {}
    ) as OpenHoursConfig;

    const timezone =
      typeof config.timezone === 'string' && config.timezone.trim().length > 0
        ? config.timezone.trim()
        : defaultTimezone;

    // Convert reference Date to tenant local time
    const { dayOfWeek, currentTime, timeMinutes } = this.getLocalTimeParts(referenceDate, timezone);

    // 1. First, check if we are within the tail of yesterday's night shift (post-midnight window)
    const yesterdayIndex =
      (DAYS_OF_WEEK.indexOf(dayOfWeek as (typeof DAYS_OF_WEEK)[number]) + 6) % 7;
    const yesterdayDay = DAYS_OF_WEEK.at(yesterdayIndex) ?? 'monday';
    // eslint-disable-next-line security/detect-object-injection
    const yesterdaySchedule = this.normalizeDaySchedule(config[yesterdayDay]);

    if (yesterdaySchedule && yesterdaySchedule.isOpen) {
      const { openMinutes, closeMinutes, crossesMidnight } = yesterdaySchedule;
      if (crossesMidnight && timeMinutes < closeMinutes) {
        return {
          isOpen: true,
          timezone,
          currentDay: dayOfWeek,
          currentTime,
          scheduleToday: `Turno iniciado em ${yesterdayDay}: ${this.formatMinutes(openMinutes)} até ${this.formatMinutes(closeMinutes)}`,
        };
      }
    }

    // 2. Check today's schedule
    // eslint-disable-next-line security/detect-object-injection
    const todaySchedule = this.normalizeDaySchedule(config[dayOfWeek]);
    if (!todaySchedule || !todaySchedule.isOpen) {
      return {
        isOpen: false,
        reason: `O estabelecimento está fechado hoje (${this.translateDay(dayOfWeek)}).`,
        timezone,
        currentDay: dayOfWeek,
        currentTime,
        scheduleToday: 'Fechado',
      };
    }

    const { openMinutes, closeMinutes, crossesMidnight } = todaySchedule;

    let isOpenNow = false;
    if (crossesMidnight) {
      // Shift started today and runs past midnight
      isOpenNow = timeMinutes >= openMinutes;
    } else {
      // Standard same-day shift
      isOpenNow = timeMinutes >= openMinutes && timeMinutes <= closeMinutes;
    }

    if (!isOpenNow) {
      const scheduleStr = `das ${this.formatMinutes(openMinutes)} às ${this.formatMinutes(closeMinutes)}`;
      return {
        isOpen: false,
        reason: `O estabelecimento está fechado no momento. Horário hoje (${this.translateDay(dayOfWeek)}): ${scheduleStr}. Horário atual: ${currentTime}.`,
        timezone,
        currentDay: dayOfWeek,
        currentTime,
        scheduleToday: scheduleStr,
      };
    }

    return {
      isOpen: true,
      timezone,
      currentDay: dayOfWeek,
      currentTime,
      scheduleToday: `das ${this.formatMinutes(openMinutes)} às ${this.formatMinutes(closeMinutes)}`,
    };
  }

  /**
   * Throws an RFC 7807 Bad Request Error if the tenant is currently closed.
   */
  public static assertOpen(
    openHoursJson: unknown,
    referenceDate?: Date,
    defaultTimezone?: string,
  ): OperatingHoursStatus {
    const status = this.evaluate(openHoursJson, referenceDate, defaultTimezone);
    if (!status.isOpen) {
      throw new BadRequestError(
        status.reason || 'O estabelecimento está temporariamente fechado para novos pedidos.',
        'STORE_CLOSED',
      );
    }
    return status;
  }

  private static getLocalTimeParts(
    date: Date,
    timeZone: string,
  ): { dayOfWeek: string; currentTime: string; timeMinutes: number } {
    let formatter: Intl.DateTimeFormat;
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        weekday: 'long',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'long',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    }

    const parts = formatter.formatToParts(date);
    const weekdayPart = parts.find((p) => p.type === 'weekday')?.value?.toLowerCase() ?? 'monday';
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const minuteStr = parts.find((p) => p.type === 'minute')?.value ?? '00';

    const hours = parseInt(hourStr, 10);
    const minutes = parseInt(minuteStr, 10);
    const timeMinutes = hours * 60 + minutes;
    const currentTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

    return { dayOfWeek: weekdayPart, currentTime, timeMinutes };
  }

  private static normalizeDaySchedule(dayRaw: unknown): {
    isOpen: boolean;
    openMinutes: number;
    closeMinutes: number;
    crossesMidnight: boolean;
  } | null {
    if (!dayRaw || typeof dayRaw !== 'object') {
      return null;
    }

    const day = dayRaw as DaySchedule;
    if (day.isOpen === false) {
      return { isOpen: false, openMinutes: 0, closeMinutes: 0, crossesMidnight: false };
    }

    const openStr = day.open || day.openTime || '18:00';
    const closeStr = day.close || day.closeTime || '23:30';

    const openMinutes = this.parseTimeToMinutes(openStr);
    const closeMinutes = this.parseTimeToMinutes(closeStr);

    const crossesMidnight = closeMinutes <= openMinutes;

    return {
      isOpen: true,
      openMinutes,
      closeMinutes,
      crossesMidnight,
    };
  }

  private static parseTimeToMinutes(timeStr: string): number {
    const [h = '0', m = '0'] = timeStr.trim().split(':');
    return parseInt(h, 10) * 60 + parseInt(m, 10);
  }

  private static formatMinutes(totalMinutes: number): string {
    const h = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  private static translateDay(day: string): string {
    const map: Record<string, string> = {
      sunday: 'Domingo',
      monday: 'Segunda-feira',
      tuesday: 'Terça-feira',
      wednesday: 'Quarta-feira',
      thursday: 'Quinta-feira',
      friday: 'Sexta-feira',
      saturday: 'Sábado',
    };
    // eslint-disable-next-line security/detect-object-injection
    return map[day] || day;
  }
}

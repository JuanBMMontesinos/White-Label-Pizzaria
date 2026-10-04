//
//  AppDelegate.swift
//  PizzariaMobile
//
//  Created for Pizzaria Platform.
//  Configures UNUserNotificationCenterDelegate, APNs device token registration,
//  urgent order notification sounds and app badge management.
//

import UIKit
import UserNotifications

public class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {

    public func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        // 1. Configura o AppDelegate como delegado de notificações em primeiro plano
        let center = UNUserNotificationCenter.current()
        center.delegate = self

        // 2. Registra Categorias de Notificação e Ações Rápidas (Interactive Notifications)
        setupNotificationCategories(center: center)

        // 3. Solicita permissões e registra para notificações remotas
        Task { @MainActor in
            _ = await PushNotificationManager.shared.requestAuthorization()
        }

        // 4. Trata inicialização a partir de notificação remota
        if let remoteNotification = launchOptions?[.remoteNotification] as? [AnyHashable: Any] {
            Task { @MainActor in
                PushNotificationManager.shared.handleNotificationOpened(userInfo: remoteNotification)
            }
        }

        return true
    }

    // MARK: - APNs Device Token Registration

    public func application(
        _ application: UIApplication,
        didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
    ) {
        Task { @MainActor in
            PushNotificationManager.shared.didRegisterForRemoteNotifications(deviceTokenData: deviceToken)
        }
    }

    public func application(
        _ application: UIApplication,
        didFailToRegisterForRemoteNotificationsWithError error: Error
    ) {
        Task { @MainActor in
            PushNotificationManager.shared.didFailToRegisterForRemoteNotifications(error: error)
        }
    }

    // MARK: - Background Push Notification

    public func application(
        _ application: UIApplication,
        didReceiveRemoteNotification userInfo: [AnyHashable: Any],
        fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
    ) {
        Task { @MainActor in
            PushNotificationManager.shared.handleNotificationPayload(userInfo: userInfo)
            completionHandler(.newData)
        }
    }

    // MARK: - UNUserNotificationCenterDelegate (Foreground Notifications)

    /**
     * Invocado quando uma notificação chega enquanto o aplicativo está ABERTO em primeiro plano (FOREGROUND).
     * Garante que o usuário receba som, banner flutuante e badge instantaneamente.
     */
    public func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        let userInfo = notification.request.content.userInfo

        Task { @MainActor in
            PushNotificationManager.shared.handleNotificationPayload(userInfo: userInfo)
        }

        let status = userInfo["status"] as? String
        let isUrgent = status == "in_transit" || status == "ready_for_pickup"

        if isUrgent {
            // Notificação urgente: som imediato, banner em destaque no topo da tela e badge
            completionHandler([.banner, .sound, .badge, .list])
        } else {
            completionHandler([.banner, .sound, .badge])
        }
    }

    /**
     * Invocado quando o usuário clica sobre a notificação nativa ou seleciona uma ação rápida.
     */
    public func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let userInfo = response.notification.request.content.userInfo

        Task { @MainActor in
            PushNotificationManager.shared.handleNotificationOpened(userInfo: userInfo)
            completionHandler()
        }
    }

    // MARK: - Helper Methods

    private func setupNotificationCategories(center: UNUserNotificationCenter) {
        let viewOrderAction = UNNotificationAction(
            identifier: "VIEW_ORDER_ACTION",
            title: "Acompanhar Pedido 🛵",
            options: [.foreground]
        )

        let orderCategory = UNNotificationCategory(
            identifier: "ORDER_STATUS",
            actions: [viewOrderAction],
            intentIdentifiers: [],
            options: [.customDismissAction]
        )

        let promoCategory = UNNotificationCategory(
            identifier: "PROMOTIONS",
            actions: [],
            intentIdentifiers: [],
            options: []
        )

        center.setNotificationCategories([orderCategory, promoCategory])
    }
}

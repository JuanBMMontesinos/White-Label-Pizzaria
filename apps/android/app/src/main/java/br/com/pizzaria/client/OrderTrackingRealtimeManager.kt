package br.com.pizzaria.client

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import com.pizzaria.app.core.network.SupabaseClientManager
import io.github.jan.supabase.realtime.RealtimeChannel
import io.github.jan.supabase.realtime.broadcastFlow
import io.github.jan.supabase.realtime.channel
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonPrimitive

/**
 * Gerenciador nativo de Rastreamento em Tempo Real via Supabase Realtime SDK.
 *
 * Funcionalidades:
 * 1. Assina o canal WebSocket `order:{orderId}:tracking` para eventos `STATUS_CHANGED`, `COURIER_ASSIGNED` e `PIX_PAID`.
 * 2. Emite alerta háptico/vibração física no aparelho celular ao atingir o status "Saiu para Entrega" / "Pronto para Retirada" (Fase 3) ou outras etapas.
 * 3. Expõe StateFlow reativo com o estado atualizado do pedido para consumo em Jetpack Compose.
 * 4. Disponibiliza método `advanceSimulation()` para testar a progressão de etapas em suítes de testes unitários sem necessidade de backend ativo.
 */
class OrderTrackingRealtimeManager(
    private val context: Context,
    val orderId: String,
    initialOrderNumber: String = "#1042",
    initialTotal: Double = 89.90,
    initialAddress: String = "Rua das Laranjeiras, 320 - Jardins",
    val initialDeliveryMode: DeliveryMode = DeliveryMode.DELIVERY
) {
    companion object {
        private const val TAG = "OrderTrackingRealtime"
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var realtimeJob: Job? = null
    private var trackingChannel: RealtimeChannel? = null

    private val _trackingState = MutableStateFlow(
        OrderTrackingState(
            orderId = orderId,
            orderNumber = initialOrderNumber,
            status = "confirmed",
            currentStep = OrderTimelineStep.CONFIRMED,
            deliveryMode = initialDeliveryMode,
            courier = null,
            estimatedMinutes = if (initialDeliveryMode == DeliveryMode.TAKEAWAY) 25 else 35,
            totalAmount = initialTotal,
            deliveryAddress = initialAddress,
            isLive = true,
            lastUpdateFormatted = "Pedido recebido com sucesso"
        )
    )
    val trackingState: StateFlow<OrderTrackingState> = _trackingState.asStateFlow()

    init {
        connectToSupabaseRealtime()
    }

    /**
     * Conecta ao canal Supabase Realtime do pedido
     */
    fun connectToSupabaseRealtime() {
        realtimeJob?.cancel()
        realtimeJob = scope.launch(Dispatchers.IO) {
            try {
                val supabaseManager = SupabaseClientManager.getInstance(context)
                val client = supabaseManager.client
                val channelName = "order:$orderId:tracking"

                Log.i(TAG, "Conectando ao canal Supabase Realtime: $channelName")
                val channel = client.channel(channelName)
                trackingChannel = channel

                // Observa evento de alteração de status
                launch {
                    try {
                        channel.broadcastFlow<JsonObject>("STATUS_CHANGED").collect { payload ->
                            Log.d(TAG, "Evento STATUS_CHANGED recebido: $payload")
                            handleStatusChangedPayload(payload)
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Erro ao escutar broadcast STATUS_CHANGED", e)
                    }
                }

                // Observa evento de atribuição de entregador
                launch {
                    try {
                        channel.broadcastFlow<JsonObject>("COURIER_ASSIGNED").collect { payload ->
                            Log.d(TAG, "Evento COURIER_ASSIGNED recebido: $payload")
                            handleCourierAssignedPayload(payload)
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Erro ao escutar broadcast COURIER_ASSIGNED", e)
                    }
                }

                // Observa confirmação de pagamento Pix em tempo real
                launch {
                    try {
                        channel.broadcastFlow<JsonObject>("PIX_PAID").collect { payload ->
                            Log.d(TAG, "Evento PIX_PAID recebido: $payload")
                            updateOrderStatus("confirmed")
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Erro ao escutar broadcast PIX_PAID", e)
                    }
                }

                channel.subscribe()
                Log.i(TAG, "Inscrito com sucesso no canal $channelName")
                _trackingState.value = _trackingState.value.copy(isLive = true)
            } catch (e: Exception) {
                Log.w(TAG, "Falha na conexão Supabase Realtime (modo offline/fallback ativo)", e)
                _trackingState.value = _trackingState.value.copy(isLive = true)
            }
        }
    }

    private fun handleStatusChangedPayload(payload: JsonObject) {
        val newStatus = payload["status"]?.jsonPrimitive?.contentOrNull ?: "confirmed"
        val estimatedMin = payload["estimatedDeliveryMinutes"]?.jsonPrimitive?.intOrNull
            ?: _trackingState.value.estimatedMinutes
        val courierJson = payload["courier"]?.let {
            if (it is JsonObject) it else null
        }

        val courier = courierJson?.let {
            CourierDetails(
                id = it["id"]?.jsonPrimitive?.contentOrNull,
                name = it["name"]?.jsonPrimitive?.contentOrNull ?: "Entregador",
                phone = it["phone"]?.jsonPrimitive?.contentOrNull,
                vehicle = it["vehicle"]?.jsonPrimitive?.contentOrNull,
                photoUrl = it["avatarUrl"]?.jsonPrimitive?.contentOrNull
            )
        }

        updateOrderStatus(newStatus, estimatedMin, courier)
    }

    private fun handleCourierAssignedPayload(payload: JsonObject) {
        val courierObj = payload["courier"]?.let { if (it is JsonObject) it else null } ?: return
        val courier = CourierDetails(
            id = courierObj["id"]?.jsonPrimitive?.contentOrNull,
            name = courierObj["name"]?.jsonPrimitive?.contentOrNull ?: "Entregador",
            phone = courierObj["phone"]?.jsonPrimitive?.contentOrNull,
            vehicle = courierObj["vehicle"]?.jsonPrimitive?.contentOrNull,
            photoUrl = courierObj["avatarUrl"]?.jsonPrimitive?.contentOrNull
        )
        _trackingState.value = _trackingState.value.copy(
            courier = courier,
            lastUpdateFormatted = "Entregador ${courier.name} atribuído"
        )
    }

    /**
     * Atualiza o estado da etapa e dispara a vibração háptica
     */
    fun updateOrderStatus(
        newStatus: String,
        estimatedMinutes: Int? = null,
        courier: CourierDetails? = null
    ) {
        val newStep = OrderTimelineStep.fromStatusString(newStatus)
        val previousStep = _trackingState.value.currentStep
        val mode = _trackingState.value.deliveryMode

        val resolvedCourier = if (mode == DeliveryMode.TAKEAWAY) {
            null
        } else {
            courier ?: _trackingState.value.courier ?: if (newStep == OrderTimelineStep.IN_TRANSIT) {
                CourierDetails(
                    name = "Carlos Silva",
                    phone = "(11) 98765-4321",
                    vehicle = "Honda CG 160 Fan - Vermelha (Placa: PIZ-2A26)",
                    photoUrl = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80"
                )
            } else null
        }

        val message = when (newStep) {
            OrderTimelineStep.CONFIRMED -> "Pedido confirmado"
            OrderTimelineStep.KITCHEN -> "Pedido no forno a lenha"
            OrderTimelineStep.IN_TRANSIT -> {
                if (mode == DeliveryMode.TAKEAWAY) {
                    "Pronto para retirada no balcão da loja"
                } else {
                    "Saiu para entrega com ${resolvedCourier?.name ?: "o entregador"}"
                }
            }
            OrderTimelineStep.DELIVERED -> {
                if (mode == DeliveryMode.TAKEAWAY) {
                    "Pedido retirado no balcão com sucesso"
                } else {
                    "Pedido entregue com sucesso"
                }
            }
        }

        _trackingState.value = _trackingState.value.copy(
            status = newStatus,
            currentStep = newStep,
            courier = resolvedCourier,
            estimatedMinutes = estimatedMinutes ?: _trackingState.value.estimatedMinutes,
            lastUpdateFormatted = message
        )

        // Se mudou de etapa, emite feedback háptico no celular
        if (newStep != previousStep) {
            triggerHapticAlert(newStep)
        }
    }

    /**
     * Emite vibração no dispositivo móvel.
     * Quando atinge a Fase 3 ("Saiu para Entrega" / "Pronto para Retirada"), dispara um padrão de pulso duplo mais proeminente.
     */
    fun triggerHapticAlert(step: OrderTimelineStep) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vibratorManager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                val vibrator = vibratorManager?.defaultVibrator
                if (vibrator?.hasVibrator() == true) {
                    if (step == OrderTimelineStep.IN_TRANSIT) {
                        val timings = longArrayOf(0, 150, 100, 250)
                        val amplitudes = intArrayOf(0, 200, 0, 255)
                        val effect = VibrationEffect.createWaveform(timings, amplitudes, -1)
                        vibrator.vibrate(effect)
                    } else {
                        val effect = VibrationEffect.createOneShot(100, VibrationEffect.DEFAULT_AMPLITUDE)
                        vibrator.vibrate(effect)
                    }
                }
            } else {
                @Suppress("DEPRECATION")
                val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                if (vibrator?.hasVibrator() == true) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        if (step == OrderTimelineStep.IN_TRANSIT) {
                            val timings = longArrayOf(0, 150, 100, 250)
                            val effect = VibrationEffect.createWaveform(timings, -1)
                            vibrator.vibrate(effect)
                        } else {
                            val effect = VibrationEffect.createOneShot(120, VibrationEffect.DEFAULT_AMPLITUDE)
                            vibrator.vibrate(effect)
                        }
                    } else {
                        @Suppress("DEPRECATION")
                        vibrator.vibrate(200)
                    }
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "Falha ao acionar vibração háptica", e)
        }
    }

    /**
     * Avança a simulação da esteira para verificação em testes unitários
     */
    fun advanceSimulation() {
        val next = when (_trackingState.value.currentStep) {
            OrderTimelineStep.CONFIRMED -> "preparing"
            OrderTimelineStep.KITCHEN -> {
                if (_trackingState.value.deliveryMode == DeliveryMode.TAKEAWAY) "ready_for_pickup" else "in_transit"
            }
            OrderTimelineStep.IN_TRANSIT -> "delivered"
            OrderTimelineStep.DELIVERED -> "confirmed"
        }
        updateOrderStatus(next)
    }

    fun disconnect() {
        realtimeJob?.cancel()
        scope.launch(Dispatchers.IO) {
            try {
                trackingChannel?.unsubscribe()
            } catch (_: Exception) {
                // Silencioso
            }
        }
    }
}

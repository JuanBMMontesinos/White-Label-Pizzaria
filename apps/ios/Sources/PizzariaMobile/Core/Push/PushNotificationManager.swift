//
//  PushNotificationManager.swift
//  PizzariaMobile
//
//  Created for Pizzaria Platform.
//  Manages native APNs push permissions, device token extraction, badge counts and payload routing.
//

import Foundation
import SwiftUI
import UserNotifications
import UIKit

public extension Notification.Name {
    static let pizzariaOrderNotificationReceived = Notification.Name("pizzariaOrderNotificationReceived")
    static let pizzariaOrderNotificationOpened = Notification.Name("pizzariaOrderNotificationOpened")
}

@MainActor
public final class PushNotificationManager: ObservableObject {
    public static let shared = PushNotificationManager()

    @Published public private(set) var authorizationStatus: UNAuthorizationStatus = .notDetermined
    @Published public private(set) var deviceToken: String? = nil
    @Published public private(set) var lastReceivedPayload: [AnyHashable: Any]? = nil
    @Published public var activeOrderId: String? = nil

    private let userDefaultsTokenKey = "pizzaria_apns_device_token"

    private init() {
        self.deviceToken = UserDefaults.standard.string(forKey: userDefaultsTokenKey)
    }

    /**
     * Solicita permissões nativas de notificação push ao usuário através de UNUserNotificationCenter.
     * Inclui alertas, badges e reprodução de sons críticos/urgentes.
     */
    public func requestAuthorization() async -> Bool {
        let center = UNUserNotificationCenter.current()
        do {
            let options: UNAuthorizationOptions = [.alert, .badge, .sound, .provisional]
            let granted = try await center.requestAuthorization(options: options)

            let settings = await center.notificationSettings()
            self.authorizationStatus = settings.authorizationStatus

            if granted {
                registerForRemoteNotifications()
            }

            return granted
        } catch {
            print("[PushNotificationManager] Falha ao solicitar autorização de notificações: \(error.localizedDescription)")
            return false
        }
    }

    /**
     * Registra o dispositivo no serviço de push da Apple (APNs) na thread principal.
     */
    public func registerForRemoteNotifications() {
        DispatchQueue.main.async {
            UIApplication.shared.registerForRemoteNotifications()
        }
    }

    /**
     * Trata o retorno do token binário do APNs recebido no AppDelegate e converte para hexadecimal.
     */
    public func didRegisterForRemoteNotifications(deviceTokenData: Data) {
        let token = deviceTokenData.map { String(format: "%02.2hhx", $0) }.joined()
        self.deviceToken = token
        UserDefaults.standard.set(token, forKey: userDefaultsTokenKey)
        print("[PushNotificationManager] Token APNs registrado com sucesso: \(token)")
    }

    /**
     * Registra erro quando o APNs falha na emissão do token.
     */
    public func didFailToRegisterForRemoteNotifications(error: Error) {
        print("[PushNotificationManager] Erro no registro de notificações remotas: \(error.localizedDescription)")
    }

    /**
     * Trata o payload de notificação recebido em Foreground ou Background.
     */
    public func handleNotificationPayload(userInfo: [AnyHashable: Any]) {
        self.lastReceivedPayload = userInfo

        if let orderId = userInfo["order_id"] as? String {
            self.activeOrderId = orderId
            NotificationCenter.default.post(
                name: .pizzariaOrderNotificationReceived,
                object: nil,
                userInfo: ["orderId": orderId]
            )
        }
    }

    /**
     * Trata o clique na notificação para navegação direta ao rastreamento do pedido.
     */
    public func handleNotificationOpened(userInfo: [AnyHashable: Any]) {
        clearBadgeCount()

        if let orderId = userInfo["order_id"] as? String {
            self.activeOrderId = orderId
            NotificationCenter.default.post(
                name: .pizzariaOrderNotificationOpened,
                object: nil,
                userInfo: ["orderId": orderId]
            )
        }
    }

    /**
     * Reseta o contador de badges do ícone do aplicativo no iOS.
     */
    public func clearBadgeCount() {
        if #available(iOS 17.0, *) {
            UNUserNotificationCenter.current().setBadgeCount(0) { error in
                if let error = error {
                    print("[PushNotificationManager] Erro ao zerar badges: \(error.localizedDescription)")
                }
            }
        } else {
            UIApplication.shared.applicationIconBadgeNumber = 0
        }
    }

    /**
     * Sincroniza o token APNs com a tabela user_devices do backend via HTTP REST
     */
    public func syncTokenWithBackend(
        backendUrl: String,
        tenantId: String,
        authToken: String
    ) async -> Bool {
        guard let token = deviceToken else {
            print("[PushNotificationManager] Nenhum token APNs disponível para sincronização.")
            return false
        }

        guard let url = URL(string: "\(backendUrl)/api/v1/devices") else {
            return false
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(tenantId, forHTTPHeaderField: "x-tenant-id")
        request.setValue("Bearer \(authToken)", forHTTPHeaderField: "Authorization")

        let body: [String: Any] = [
            "platform": "ios",
            "apnsToken": token,
            "deviceName": UIDevice.current.name,
            "deviceModel": UIDevice.current.model,
            "osVersion": "iOS \(UIDevice.current.systemVersion)",
            "appVersion": "1.0.0"
        ]

        do {
            request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [])
            let (_, response) = try await URLSession.shared.data(for: request)
            if let httpResponse = response as? HTTPURLResponse, (200...299).contains(httpResponse.statusCode) {
                print("[PushNotificationManager] Dispositivo iOS sincronizado com sucesso no backend.")
                return true
            }
            return false
        } catch {
            print("[PushNotificationManager] Falha ao enviar token para o backend: \(error.localizedDescription)")
            return false
        }
    }
}

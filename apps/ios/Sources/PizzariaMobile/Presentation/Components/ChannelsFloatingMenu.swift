import SwiftUI
import UIKit

// MARK: - Helper para Abertura de Deep Links (WhatsApp e Telegram)
public enum ChannelsUrlHelper {
    public static func openWhatsApp(phoneClean: String, message: String) {
        let clean = phoneClean.components(separatedBy: CharacterSet.decimalDigits.inverted).joined()
        guard let encoded = message.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) else { return }

        let appUrl = URL(string: "whatsapp://send?phone=\(clean)&text=\(encoded)")
        let webUrl = URL(string: "https://wa.me/\(clean)?text=\(encoded)")

        if let app = appUrl, UIApplication.shared.canOpenURL(app) {
            UIApplication.shared.open(app)
        } else if let web = webUrl {
            UIApplication.shared.open(web)
        }
    }

    public static func openTelegram(botUsername: String) {
        let clean = botUsername.replacingOccurrences(of: "@", with: "")
        let appUrl = URL(string: "tg://resolve?domain=\(clean)")
        let webUrl = URL(string: "https://t.me/\(clean)")

        if let app = appUrl, UIApplication.shared.canOpenURL(app) {
            UIApplication.shared.open(app)
        } else if let web = webUrl {
            UIApplication.shared.open(web)
        }
    }
}

// MARK: - Botão Flutuante (FAB) com Menu Retrátil para Pedidos via IA
public struct ChannelsFloatingMenu: View {
    public let tenant: TenantBrand
    @State private var isExpanded: Bool = false

    public init(tenant: TenantBrand) {
        self.tenant = tenant
    }

    public var body: some View {
        let channels = tenant.channels
        if !channels.whatsappEnabled && !channels.telegramEnabled {
            EmptyView()
        } else {
            VStack(alignment: .trailing, spacing: 10) {
                if isExpanded {
                    VStack(alignment: .leading, spacing: 12) {
                        // Header com Atendente IA
                        HStack {
                            ZStack {
                                Circle()
                                    .fill(Color(hex: tenant.primaryColorHex).opacity(0.2))
                                    .frame(width: 36, height: 36)
                                Text("🤖")
                                    .font(.system(size: 18))
                            }

                            VStack(alignment: .leading, spacing: 2) {
                                HStack(spacing: 6) {
                                    Text("Atendente \(channels.agentName)")
                                        .font(.system(size: 13, weight: .bold))
                                        .foregroundColor(.white)
                                    Circle()
                                        .fill(Color.green)
                                        .frame(width: 6, height: 6)
                                }
                                Text("Online 24h • IA & Atendimento")
                                    .font(.system(size: 10))
                                    .foregroundColor(Color.gray)
                            }

                            Spacer()

                            Button {
                                withAnimation(.spring()) {
                                    isExpanded = false
                                }
                            } label: {
                                Image(systemName: "xmark")
                                    .font(.system(size: 12, weight: .bold))
                                    .foregroundColor(.gray)
                                    .padding(6)
                                    .background(Color.white.opacity(0.1))
                                    .clipShape(Circle())
                            }
                        }

                        Text(channels.agentWelcomeMessage ?? "Peça pelo WhatsApp ou Telegram! Anotamos seu pedido em instantes.")
                            .font(.system(size: 11))
                            .foregroundColor(Color(hex: "#DCCAC3"))
                            .lineLimit(3)

                        Divider().background(Color.white.opacity(0.1))

                        // Botão WhatsApp
                        if channels.whatsappEnabled {
                            let phone = channels.whatsappPhoneNumberClean ?? "5511999998888"
                            let msg = "Olá! Gostaria de consultar o cardápio e fazer um pedido na \(tenant.name)."

                            Button {
                                ChannelsUrlHelper.openWhatsApp(phoneClean: phone, message: msg)
                            } label: {
                                HStack {
                                    Text("💬")
                                        .font(.system(size: 16))
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text("Pedir pelo WhatsApp")
                                            .font(.system(size: 12, weight: .bold))
                                            .foregroundColor(.white)
                                        Text(channels.whatsappPhoneNumber ?? "Atendimento Imediato")
                                            .font(.system(size: 10))
                                            .foregroundColor(Color(hex: "#A7F3D0"))
                                    }
                                    Spacer()
                                    Image(systemName: "arrow.right")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundColor(Color(hex: "#34D399"))
                                }
                                .padding(.horizontal, 12)
                                .padding(.vertical, 10)
                                .background(Color(hex: "#0F3923"))
                                .cornerRadius(12)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 12)
                                        .stroke(Color(hex: "#10B981"), lineWidth: 1)
                                )
                            }
                        }

                        // Botão Telegram
                        if channels.telegramEnabled {
                            let user = (channels.telegramBotUsername ?? "PizzariaLuigiBot").replacingOccurrences(of: "@", with: "")

                            Button {
                                ChannelsUrlHelper.openTelegram(botUsername: user)
                            } label: {
                                HStack {
                                    Text("✈️")
                                        .font(.system(size: 16))
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text("Pedir pelo Telegram")
                                            .font(.system(size: 12, weight: .bold))
                                            .foregroundColor(.white)
                                        Text("@\(user)")
                                            .font(.system(size: 10))
                                            .foregroundColor(Color(hex: "#BAE6FD"))
                                    }
                                    Spacer()
                                    Image(systemName: "arrow.right")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundColor(Color(hex: "#38BDF8"))
                                }
                                .padding(.horizontal, 12)
                                .padding(.vertical, 10)
                                .background(Color(hex: "#0C2E4E"))
                                .cornerRadius(12)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 12)
                                        .stroke(Color(hex: "#38BDF8"), lineWidth: 1)
                                )
                            }
                        }
                    }
                    .padding(14)
                    .frame(width: 300)
                    .background(Color(hex: "#1E1714"))
                    .cornerRadius(20)
                    .overlay(
                        RoundedRectangle(cornerRadius: 20)
                            .stroke(Color(hex: "#3E2E27"), lineWidth: 1)
                    )
                    .shadow(color: Color.black.opacity(0.4), radius: 10, x: 0, y: 5)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                }

                // Botão Circular Flutuante
                Button {
                    withAnimation(.spring()) {
                        isExpanded.toggle()
                    }
                } label: {
                    ZStack {
                        Circle()
                            .fill(LinearGradient(
                                colors: [Color(hex: "#10B981"), Color(hex: "#059669")],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ))
                            .frame(width: 56, height: 56)
                            .shadow(color: Color(hex: "#10B981").opacity(0.4), radius: 6, x: 0, y: 3)

                        Text("🤖")
                            .font(.system(size: 26))
                    }
                }
            }
            .padding(.trailing, 16)
            .padding(.bottom, 16)
        }
    }
}

// MARK: - Card de Contato no Rodapé da Tela de Cardápio
public struct ChannelsContactCard: View {
    public let tenant: TenantBrand

    public init(tenant: TenantBrand) {
        self.tenant = tenant
    }

    public var body: some View {
        let channels = tenant.channels
        if channels.whatsappEnabled || channels.telegramEnabled {
            VStack(alignment: .leading, spacing: 10) {
                HStack(alignment: .center, spacing: 10) {
                    Text("🤖")
                        .font(.system(size: 24))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Peça com o atendente virtual \(channels.agentName)")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundColor(.white)
                        Text("Cardápio completo, status ao vivo e lançamento no forno KDS")
                            .font(.system(size: 11))
                            .foregroundColor(Color(hex: "#DCCAC3"))
                    }
                }

                HStack(spacing: 8) {
                    if channels.whatsappEnabled {
                        let phone = channels.whatsappPhoneNumberClean ?? "5511999998888"
                        let msg = "Olá! Gostaria de fazer um pedido na \(tenant.name)."

                        Button {
                            ChannelsUrlHelper.openWhatsApp(phoneClean: phone, message: msg)
                        } label: {
                            Text("WhatsApp")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 8)
                                .background(Color(hex: "#10B981"))
                                .cornerRadius(10)
                        }
                    }

                    if channels.telegramEnabled {
                        let user = (channels.telegramBotUsername ?? "PizzariaLuigiBot").replacingOccurrences(of: "@", with: "")

                        Button {
                            ChannelsUrlHelper.openTelegram(botUsername: user)
                        } label: {
                            Text("Telegram")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 8)
                                .background(Color(hex: "#0284C7"))
                                .cornerRadius(10)
                        }
                    }
                }
            }
            .padding(14)
            .background(Color(hex: "#281E1A"))
            .cornerRadius(16)
            .overlay(
                RoundedRectangle(cornerRadius: 16)
                    .stroke(Color(hex: "#3E2E27"), lineWidth: 1)
            )
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
        }
    }
}

//
//  KeychainManager.swift
//  PizzariaMobile
//
//  Implementação nativa de armazenamento criptografado no Keychain do iOS
//  com chamadas explícitas de SecItemAdd, SecItemCopyMatching, SecItemUpdate e SecItemDelete.
//  Configurado com acessibilidade kSecAttrAccessibleAfterFirstUnlock.
//

import Foundation
import Security

public enum KeychainError: LocalizedError, Equatable {
    case duplicateItem
    case itemNotFound
    case unhandledError(status: OSStatus)
    case conversionError

    public var errorDescription: String? {
        switch self {
        case .duplicateItem:
            return "Item já existente no Keychain."
        case .itemNotFound:
            return "Item não localizado no Keychain."
        case .unhandledError(let status):
            if #available(iOS 11.3, *) {
                return SecCopyErrorMessageString(status, nil) as String? ?? "Erro OSStatus: \(status)"
            }
            return "Erro desconhecido do Keychain: \(status)"
        case .conversionError:
            return "Falha na conversão de formato de dados."
        }
    }
}

public final class KeychainManager: @unchecked Sendable {
    public static let shared = KeychainManager()

    private let service: String
    private let accessGroup: String?
    private let lock = NSLock()

    public static let defaultTenantSlug = "bella-napoli"

    public enum Keys {
        public static let accessToken = "pizzaria_jwt_access_token"
        public static let refreshToken = "pizzaria_jwt_refresh_token"
        public static let tenantSlug = "pizzaria_tenant_slug"
        public static let userSession = "pizzaria_user_session"
    }

    public init(
        service: String = "com.pizzaria.mobile.keychain",
        accessGroup: String? = nil
    ) {
        self.service = service
        self.accessGroup = accessGroup
    }

    // MARK: - Primitivos do Keychain com Chamadas Nativas

    /// Salva dados no Keychain utilizando chamadas nativas de SecItemAdd / SecItemUpdate
    /// com acessibilidade estrita kSecAttrAccessibleAfterFirstUnlock.
    @discardableResult
    public func save(key: String, data: Data) -> Result<Void, KeychainError> {
        lock.lock()
        defer { lock.unlock() }

        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock,
            kSecValueData as String: data
        ]

        if let group = accessGroup {
            query[kSecAttrAccessGroup as String] = group
        }

        // Tenta adicionar diretamente
        let status = SecItemAdd(query as CFDictionary, nil)

        if status == errSecDuplicateItem {
            // Se já existe, atualiza através de SecItemUpdate
            let updateQuery: [String: Any] = [
                kSecClass as String: kSecClassGenericPassword,
                kSecAttrService as String: service,
                kSecAttrAccount as String: key
            ]

            let attributesToUpdate: [String: Any] = [
                kSecValueData as String: data,
                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock
            ]

            let updateStatus = SecItemUpdate(updateQuery as CFDictionary, attributesToUpdate as CFDictionary)
            if updateStatus == errSecSuccess {
                return .success(())
            } else {
                return .failure(.unhandledError(status: updateStatus))
            }
        } else if status == errSecSuccess {
            return .success(())
        } else {
            return .failure(.unhandledError(status: status))
        }
    }

    /// Lê dados armazenados no Keychain via chamada nativa SecItemCopyMatching.
    public func read(key: String) -> Data? {
        lock.lock()
        defer { lock.unlock() }

        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]

        if let group = accessGroup {
            query[kSecAttrAccessGroup as String] = group
        }

        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)

        guard status == errSecSuccess, let data = item as? Data else {
            return nil
        }

        return data
    }

    /// Remove item do Keychain via chamada nativa SecItemDelete.
    @discardableResult
    public func delete(key: String) -> Bool {
        lock.lock()
        defer { lock.unlock() }

        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key
        ]

        if let group = accessGroup {
            query[kSecAttrAccessGroup as String] = group
        }

        let status = SecItemDelete(query as CFDictionary)
        return status == errSecSuccess || status == errSecItemNotFound
    }

    // MARK: - Helpers de Tipos Comuns

    @discardableResult
    public func saveString(key: String, value: String) -> Result<Void, KeychainError> {
        guard let data = value.data(using: .utf8) else {
            return .failure(.conversionError)
        }
        return save(key: key, data: data)
    }

    public func readString(key: String) -> String? {
        guard let data = read(key: key) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    // MARK: - Gestão de Tokens e Sessões Multi-Tenant

    public func saveAccessToken(_ token: String) {
        saveString(key: Keys.accessToken, value: token)
    }

    public func getAccessToken() -> String? {
        return readString(key: Keys.accessToken)
    }

    public func saveRefreshToken(_ token: String) {
        saveString(key: Keys.refreshToken, value: token)
    }

    public func getRefreshToken() -> String? {
        return readString(key: Keys.refreshToken)
    }

    public func saveTenantSlug(_ slug: String) {
        saveString(key: Keys.tenantSlug, value: slug.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    public func getTenantSlug() -> String {
        return readString(key: Keys.tenantSlug) ?? Self.defaultTenantSlug
    }

    public func clearSession() {
        let currentTenant = getTenantSlug()
        delete(key: Keys.accessToken)
        delete(key: Keys.refreshToken)
        delete(key: Keys.userSession)
        // Preserva o tenant selecionado pelo usuário
        saveTenantSlug(currentTenant)
    }

    public func clearAll() {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service
        ]
        SecItemDelete(query as CFDictionary)
    }
}

//
//  SupabaseClientManager.swift
//  PizzariaMobile
//
//  Cliente Supabase Mobile Unificado para iOS.
//  Injeta o cabeçalho X-Tenant-Slug, persiste credenciais no Keychain nativo
//  e gerencia renovação transparente de tokens JWT.
//

import Foundation
import Supabase

/// Adaptador de armazenamento seguro que conecta o módulo Auth do Supabase ao Keychain nativo.
public final class KeychainAuthLocalStorage: AuthLocalStorage, @unchecked Sendable {
    private let keychain: KeychainManager

    public init(keychain: KeychainManager = .shared) {
        self.keychain = keychain
    }

    public func store(key: String, value: Data) throws {
        let result = keychain.save(key: key, data: value)
        if case .failure(let error) = result {
            throw error
        }
    }

    public func retrieve(key: String) throws -> Data? {
        return keychain.read(key: key)
    }

    public func remove(key: String) throws {
        keychain.delete(key: key)
    }
}

public final class SupabaseClientManager: @unchecked Sendable {
    public static let shared = SupabaseClientManager()

    public static let defaultURL = URL(string: "https://supabase.pizzaria.local")!
    public static let defaultKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy_anon_public_key_for_development"

    private let keychain: KeychainManager
    private let lock = NSLock()
    private var _client: SupabaseClient?

    public init(keychain: KeychainManager = .shared) {
        self.keychain = keychain
    }

    /// Retorna a instância configurada do SupabaseClient com os headers de tenant atualizados.
    public var client: SupabaseClient {
        lock.lock()
        defer { lock.unlock() }

        if let existing = _client {
            return existing
        }

        let currentTenant = keychain.getTenantSlug()
        let storage = KeychainAuthLocalStorage(keychain: keychain)

        let newClient = SupabaseClient(
            supabaseURL: Self.defaultURL,
            supabaseKey: Self.defaultKey,
            options: SupabaseClientOptions(
                headers: [
                    "X-Tenant-Slug": currentTenant
                ],
                auth: SupabaseClientOptions.AuthOptions(
                    storage: storage,
                    autoRefreshToken: true
                )
            )
        )

        _client = newClient
        return newClient
    }

    /// Atualiza dinamicamente o inquilino ativo e reinicia o cliente com o novo header X-Tenant-Slug.
    public func setTenantSlug(_ slug: String) {
        lock.lock()
        defer { lock.unlock() }

        let clean = slug.trimmingCharacters(in: .whitespacesAndNewlines)
        keychain.saveTenantSlug(clean)
        _client = nil // Força recriação na próxima chamada com o novo cabeçalho
    }

    public func getTenantSlug() -> String {
        return keychain.getTenantSlug()
    }

    /// Valida e renova sessão automaticamente se necessário.
    public func ensureValidSession() async -> Bool {
        do {
            _ = try await client.auth.session
            return true
        } catch {
            do {
                _ = try await client.auth.refreshSession()
                return true
            } catch {
                return false
            }
        }
    }

    /// Encerra a sessão e limpa os tokens do Keychain.
    public func signOut() async {
        do {
            try await client.auth.signOut()
        } catch {
            // Continua para limpeza local mesmo em falha remota
        }
        keychain.clearSession()
        lock.lock()
        _client = nil
        lock.unlock()
    }
}

//
//  KeychainManagerTests.swift
//  PizzariaMobileTests
//

import XCTest
@testable import PizzariaMobile

final class KeychainManagerTests: XCTestCase {
    private var sut: KeychainManager!

    override func setUp() {
        super.setUp()
        sut = KeychainManager(service: "com.pizzaria.tests.keychain")
        sut.clearAll()
    }

    override func tearDown() {
        sut.clearAll()
        sut = nil
        super.tearDown()
    }

    func testSaveAndRetrieveAccessToken() {
        let token = "sample-jwt-access-token"
        sut.saveAccessToken(token)

        let retrieved = sut.getAccessToken()
        XCTAssertEqual(retrieved, token)
    }

    func testSaveAndRetrieveTenantSlug() {
        let tenant = "fornalha-artesanal"
        sut.saveTenantSlug(tenant)

        let retrieved = sut.getTenantSlug()
        XCTAssertEqual(retrieved, tenant)
    }

    func testDefaultTenantSlug() {
        let defaultSlug = sut.getTenantSlug()
        XCTAssertEqual(defaultSlug, KeychainManager.defaultTenantSlug)
    }

    func testClearSessionPreservesTenant() {
        sut.saveTenantSlug("roma-pizzas")
        sut.saveAccessToken("token-to-delete")
        sut.saveRefreshToken("refresh-to-delete")

        sut.clearSession()

        XCTAssertNil(sut.getAccessToken())
        XCTAssertNil(sut.getRefreshToken())
        XCTAssertEqual(sut.getTenantSlug(), "roma-pizzas")
    }
}

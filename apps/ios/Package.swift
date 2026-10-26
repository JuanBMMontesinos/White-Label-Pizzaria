// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "PizzariaMobile",
    platforms: [
        .iOS(.v17),
        .macOS(.v14)
    ],
    products: [
        .library(
            name: "PizzariaMobile",
            targets: ["PizzariaMobile"]
        ),
    ],
    dependencies: [
        .package(url: "https://github.com/supabase/supabase-swift.git", from: "2.26.0")
    ],
    targets: [
        .target(
            name: "PizzariaMobile",
            dependencies: [
                .product(name: "Supabase", package: "supabase-swift")
            ],
            path: "Sources/PizzariaMobile",
            exclude: [
                "App/Info.plist"
            ]
        ),
        .testTarget(
            name: "PizzariaMobileTests",
            dependencies: ["PizzariaMobile"],
            path: "Tests/PizzariaMobileTests"
        )
    ]
)

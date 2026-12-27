import Foundation
import UIKit
import DeclaredAgeRange

@objc class LiftosaurAgeSignalsImpl: NSObject {
  @objc static let shared = LiftosaurAgeSignalsImpl()

  private static let minAge = 13
  private static let attributionMinAge = 16

  @objc func check(viewController: UIViewController?, completion: @escaping ([String: Any]) -> Void) {
    guard #available(iOS 26.2, *) else {
      completion(["kind": "unavailable"])
      return
    }
    Task { @MainActor in
      completion(await self.run(viewController: viewController))
    }
  }

  @available(iOS 26.2, *)
  @MainActor
  private func run(viewController: UIViewController?) async -> [String: Any] {
    do {
      let eligible = try await AgeRangeService.shared.isEligibleForAgeFeatures
      if !eligible {
        return ["kind": "notApplicable"]
      }
      guard let viewController = viewController else {
        return ["kind": "error", "code": "no_view_controller"]
      }
      let response = try await AgeRangeService.shared.requestAgeRange(
        ageGates: Self.minAge, Self.attributionMinAge, in: viewController
      )
      switch response {
      case .declinedSharing:
        return ["kind": "declined"]
      case .sharing(let range):
        var result: [String: Any] = ["kind": "shared"]
        if let lower = range.lowerBound {
          result["lower"] = lower
        }
        if let upper = range.upperBound {
          result["upper"] = upper
        }
        if let declaration = range.ageRangeDeclaration {
          result["source"] = String(describing: declaration)
        }
        return result
      @unknown default:
        return ["kind": "error", "code": "unknown_response"]
      }
    } catch {
      return ["kind": "error", "code": String(describing: error)]
    }
  }
}

// GameCenterPlugin.swift
// 用法：在 Xcode 里把它拖进 ios/App/App（Target 勾 App，Create groups 即可），
// 然后 App 的 Signing & Capabilities 里加 Game Center。
// 前端调用：window.Capacitor.Plugins.GameCenter.showLeaderboard({ leaderboardId: "bfmcat_catches" })

import Foundation
import Capacitor
import GameKit

@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "showLeaderboard", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScore", returnType: CAPPluginReturnPromise)
    ]

    private func withPlayer(_ completion: @escaping (GKLocalPlayer?) -> Void) {
        let player = GKLocalPlayer.local
        if player.isAuthenticated { completion(player); return }
        player.authenticateHandler = { [weak self] viewController, _ in
            if let vc = viewController {
                DispatchQueue.main.async { self?.bridge?.viewController?.present(vc, animated: true) }
                return
            }
            completion(player.isAuthenticated ? player : nil)
        }
    }

    @objc func showLeaderboard(_ call: CAPPluginCall) {
        let boardId = call.getString("leaderboardId") ?? "bfmcat_catches"
        withPlayer { player in
            guard let _ = player else {
                call.reject("还没登录 Game Center")
                return
            }
            DispatchQueue.main.async {
                let vc = GKGameCenterViewController(leaderboardID: boardId, playerScope: .global, timeScope: .allTime)
                vc.gameCenterDelegate = nil
                self.bridge?.viewController?.present(vc, animated: true)
                call.resolve()
            }
        }
    }

    @objc func submitScore(_ call: CAPPluginCall) {
        let boardId = call.getString("leaderboardId") ?? "bfmcat_catches"
        let score = call.getInt("score") ?? 0
        guard score > 0 else { call.resolve(); return }
        withPlayer { player in
            guard let _ = player else {
                call.reject("还没登录 Game Center")
                return
            }
            GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local,
                                      leaderboardIDs: [boardId]) { error in
                if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
            }
        }
    }
}

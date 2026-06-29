# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

Bookmark Lens は Chrome のブックマークを**読み取り専用**でサイドパネルに仮想グルーピング表示する Manifest V3 拡張機能。元のブックマークデータ（フォルダ構造）は一切変更しない。

## ビルド / テスト / 実行

- **ビルド手順なし**: バニラ JS / HTML / CSS のみ。npm・バンドラ・依存関係・テストフレームワークは存在しない。
- **読み込み方法**: `chrome://extensions/` →「デベロッパーモード」ON →「パッケージ化されていない拡張機能を読み込む」→このフォルダを選択。
- **変更の反映**: 編集後、拡張機能カードの再読み込みボタンを押すか、サイドパネル内の ↻ ボタンでブックマークを再取得。

## アーキテクチャ

3 つのコンテキストで構成される MV3 拡張:

- [background.js](background.js): service worker。`onInstalled` / `onStartup` で `setPanelBehavior({ openPanelOnActionClick: true })` を設定し、ツールバーアイコンクリックでサイドパネルを開くようにするだけ。
- [sidepanel.html](sidepanel.html) + [sidepanel.css](sidepanel.css): サイドパネル UI。ヘッダーに表示モード切替・検索・期間フィルタ、`<main id="app">` に結果を描画。空状態は `#emptyTemplate` の `<template>` を clone。
- [sidepanel.js](sidepanel.js): 全ロジック。フレームワークなしの素の DOM 操作。

### データフロー ([sidepanel.js](sidepanel.js))

1. `loadBookmarks()` が `chrome.bookmarks.getTree()` を呼び、`walk()` でツリーを再帰探索。`node.url` を持つノードだけを `parseBookmark()` でフラットなオブジェクト（`{ id, title, url, domain, date, dateAdded, path }`）に変換。`path` は祖先フォルダ名を ` / ` で連結した元フォルダパス。`dateAdded` 降順でソート。
2. `render()` が `applyFilters()`（期間 + 検索クエリ）を適用 → `currentMode` に応じて `renderGrouped()` を 2 つのキー（`date`/`domain`）の順で呼ぶ。
3. `groupByTwoKeys()` で primary → secondary の 2 段ネストにグルーピングし、`<section>` + `<details>` で描画。

### 状態管理

モジュールトップレベルのミュータブル変数 (`bookmarks`, `currentMode`, `currentQuery`, `currentRange`) が唯一の状態。各イベントハンドラがこれらを更新して `render()` を再呼び出しする（全 DOM 再構築）。

## 重要な制約

- **読み取り専用を厳守**: `chrome.bookmarks` の `create` / `move` / `remove` / `removeTree` / `update` は使わない。`getTree()` のみ。これがこの拡張の中心的な設計方針なので破ってはならない。
- **権限**: [manifest.json](manifest.json) の `permissions` は `bookmarks` / `sidePanel` / `tabs`。ブックマーク起動は `chrome.tabs.create()`（新規タブ）で行い、`window.open` やリンクのデフォルト遷移は使わない。
- **ファビコン**: `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=...&size=16` で Chrome の `_favicon` API を利用。
- **UI 文言は日本語**。

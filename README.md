# xdebug-trace-viewer

Xdebug トレースファイルを解析・可視化するWebアプリケーションです。

## 機能

- **トレースファイルのアップロード**: xdebug.trace_format=0 または 1 形式に対応
- **ツリービュー**: 関数呼び出しの階層構造を可視化
- **統計情報**: 関数ごとの呼び出し回数、実行時間、メモリ使用量を集計
- **検索機能**: 関数名で検索してハイライト表示
- **パフォーマンス分析**: 実行時間とメモリ増減をヒートマップで可視化

## オンラインで使用

https://GitHub30.github.io/xdebug-trace-viewer/

## 開発

### セットアップ

```bash
npm install
```

### 開発サーバーを起動

```bash
npm run dev
```

### ビルド

```bash
npm run build
```

### プレビュー

```bash
npm run preview
```

## 使用方法

1. オンラインで [xdebug-trace-viewer](https://GitHub30.github.io/xdebug-trace-viewer/) にアクセス
2. 「ファイルを選択」ボタンからXdebugトレースファイルをアップロード
3. ツリービューで関数呼び出しの階層構造を確認
4. 関数をクリックして詳細情報を表示
5. 統計情報タブでパフォーマンス統計を確認

## php.ini の推奨設定

```ini
xdebug.mode=trace
xdebug.trace_format=1
xdebug.collect_params=4
xdebug.collect_return=1
```

## デプロイ

このプロジェクトは GitHub Actions で自動デプロイされます。`main` ブランチへのプッシュで自動的にビルド・デプロイが実行されます。
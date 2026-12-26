# みらい議会マップ（非公式）

[![CI](https://github.com/OchiK/mirai-gikai-map/actions/workflows/ci.yml/badge.svg)](https://github.com/OchiK/mirai-gikai-map/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

全国の自治体議会における「みらい議会」インスタンスの開設状況を可視化・集約する非公式ポータルサイトです。

**公開サイト**: https://mirai-gikai-map.vercel.app/

> [!NOTE]
> 本プロジェクトは有志が運営する非公式のポータルです。チームみらい、および各地方議会の公式サービスではなく、これらの団体とは一切関係ありません。

## 主な機能

- **[全国マップ](https://mirai-gikai-map.vercel.app/)**: 都道府県ごとの議会カバー率・人口カバー率を塗り分け表示（MapLibre GL JS + TopoJSON）
- **都道府県別ページ（47ページ）**: 市区町村単位のドリルダウンマップと、その都道府県内のサイト一覧（例: [宮城県](https://mirai-gikai-map.vercel.app/pref/04/) / [東京都](https://mirai-gikai-map.vercel.app/pref/13/)）
- **[掲載一覧](https://mirai-gikai-map.vercel.app/sites/)**: 登録済みの「みらい議会」サイト（現在245件）の一覧・検索・絞り込み
- **ランキング**: 都道府県ごとの議会カバー率・人口カバー率ランキング
- **[このサイトについて](https://mirai-gikai-map.vercel.app/about/)**: カバー率の定義・母数・データ出典・自動更新ルール
- **[登録申請](https://mirai-gikai-map.vercel.app/submit/)**: 掲載基準の確認と GitHub Issue テンプレートからの申請

## Machine-readable data

The build generates these public files from the registry and municipality data:

- [llms.txt](https://mirai-gikai-map.vercel.app/llms.txt): Japanese overview and links.
- [llms-full.txt](https://mirai-gikai-map.vercel.app/llms-full.txt): All prefecture metrics and registered sites.
- [coverage.json](https://mirai-gikai-map.vercel.app/api/coverage.json): National and ranked prefecture metrics.
- [sites.json](https://mirai-gikai-map.vercel.app/api/sites.json): All entries, including stopped and directory-only sites, with explicit coverage flags. Internal curator notes are excluded.

`registry_updated_on` reflects registry additions and recorded health-check results in Asia/Tokyo. It does not track every edit to existing entries or municipality/population data; population has its own `population_reference_date`. Vercel is configured for public CORS on these files. These local changes take effect after deployment.

To rasterize `public/og.svg` to `public/og.png`, run this exact command from the repository root with the installed transitive `sharp@0.34.5`. It uses the SVG's font stack: Hiragino Sans, then Noto Sans CJK JP, then sans-serif. Use the same installed fonts to reproduce the image; different fonts may change the output.

```bash
rtk proxy node -e 'require("./node_modules/.pnpm/sharp@0.34.5/node_modules/sharp")("public/og.svg").png({palette:true}).toFile("public/og.png").catch(e=>{console.error(e);process.exitCode=1})'
```

## アーキテクチャ

| 項目 | 内容 |
| --- | --- |
| フレームワーク | Astro（静的出力 / SSG） |
| 地図 | MapLibre GL JS + TopoJSON（`public/geo/`） |
| データ | Git 管理のファイル（`data/sites.yaml`, `data/municipalities.csv`） |
| 指標計算 | `src/lib/metrics.ts` に集約（ページ・コンポーネントでは計算しない） |
| ホスティング | Vercel |
| CI | GitHub Actions（lint / typecheck / test / validate / build） |

```
data/
  sites.yaml            # 登録サイト一覧（手動キュレーション）
  municipalities.csv    # 自治体マスタ（pnpm build:data で生成、手編集禁止）
  raw/                  # 総務省・地理データの元ファイル
public/geo/             # TopoJSON（pnpm build:geo* で生成、手編集禁止）
scripts/                # データ生成・検証スクリプト
src/
  lib/                  # データ読み込み・指標計算
  components/           # 地図・ランキング・カードなど
  pages/                # トップ、/pref/[code]、/sites、/submit、/about
tests/                  # Vitest テスト
```

## 開発

### 前提条件

- Node.js 22+
- pnpm 10+

### セットアップ

```bash
pnpm install
pnpm dev
```

### コマンド一覧

| コマンド | 内容 |
| --- | --- |
| `pnpm dev` | 開発サーバーを起動 |
| `pnpm build` | 型チェック（`astro check`）と静的ビルド |
| `pnpm preview` | ビルド結果をローカルで確認 |
| `pnpm validate` | `data/sites.yaml` のスキーマと自治体コードの整合性を検証 |
| `pnpm test` | ユニットテストを実行（Vitest） |
| `pnpm lint` | Biome による lint / フォーマットチェック |
| `pnpm typecheck` | `astro check` と `tsc --noEmit` |
| `pnpm build:data` | 総務省の住民基本台帳人口・全国地方公共団体コードから `data/municipalities.csv` を再生成 |
| `pnpm build:geo` | `public/geo/prefectures.topojson` を再生成 |
| `pnpm build:geo:municipalities` | `public/geo/municipalities/*.topojson` を再生成 |

元データの入手先は [data/raw/README.md](data/raw/README.md) を参照してください。

## コントリビューション

- **サイトの掲載申請**: [Issue テンプレート「サイト掲載申請」](https://github.com/OchiK/mirai-gikai-map/issues/new/choose)から申請してください。内容を確認のうえ、管理者が `data/sites.yaml` に登録します。
- **Pull Request**: PR テンプレートのチェックリストに沿って、`pnpm validate` と `pnpm test` が通ることを確認してください。
- **データの扱い**:
  - `data/municipalities.csv` と `public/geo/*` は手で編集せず、生成スクリプトを修正して再生成してください。
  - 自治体コード（全国地方公共団体コード）は常に文字列として扱います（例: `"01100"`）。

運営ルールの詳細は [PLAN.md](PLAN.md) と [CLAUDE.md](CLAUDE.md) を参照してください。

## ライセンス

ソースコードは [MIT License](LICENSE) で公開しています。

地図・統計データはそれぞれの提供元の利用条件に従います（総務省「住民基本台帳に基づく人口」「全国地方公共団体コード」、地球地図日本、国土数値情報 行政区域）。

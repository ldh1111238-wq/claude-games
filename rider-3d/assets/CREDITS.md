# rider-3d v6 에셋 출처 (모두 CC0 · 로컬 번들 · 런타임 외부 CDN 0건)

## HDRI 환경맵 (`assets/env/`, Poly Haven, CC0 1.0)
| 파일 | 원본 | 해상도 | 크기 |
|---|---|---|---|
| golden.hdr | Poly Haven `venice_sunset` (https://polyhaven.com/a/venice_sunset) | 1K equirect | 1.44 MB |
| day.hdr | Poly Haven `kloofendal_48d_partly_cloudy_puresky` (https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | 1K equirect | 1.44 MB |
| night.hdr | Poly Haven `satara_night_no_lamps` (https://polyhaven.com/a/satara_night_no_lamps) | 1K equirect | 1.86 MB |

RGBELoader로 읽어 PMREMGenerator로 환경맵화 → scene.environment (금속·유리·헬멧·젖은 노면 반사).

## PBR 텍스처 (`assets/tex/`, ambientCG, CC0 1.0 — 1K 원본을 768/512px JPEG로 최적화)
| 접두 | ambientCG 원본 | 사용 맵 | 용도 |
|---|---|---|---|
| asphalt_ | `Asphalt033` (https://ambientcg.com/a/Asphalt033) | albedo / normal(GL) / roughness | 도로·교차로·지면 노멀 |
| road_ | `Road012A` (https://ambientcg.com/a/Road012A) | albedo / normal / roughness | 번들 예비(지면) |
| paving_ | `PavingStones138` (https://ambientcg.com/a/PavingStones138) | albedo / normal / roughness | 홍대·종로 보도(코블·벽돌포장) |
| brick_ | `Bricks060` (https://ambientcg.com/a/Bricks060) | albedo / normal / roughness | 벽돌 외벽 노멀·러프니스 + 미세결 |
| concrete_ | `Concrete034` (https://ambientcg.com/a/Concrete034) | albedo / normal / roughness | 콘크리트·호텔·상가 외벽, 보도, 실내 타일 |
| rooftile_ | `RoofingTiles012A` (https://ambientcg.com/a/RoofingTiles012A) | albedo / normal / roughness | 한옥 기와 노멀·러프니스 |
| woodfloor_ | `WoodFloor051` (https://ambientcg.com/a/WoodFloor051) | albedo / normal / roughness | 실내 우드 플로어·한옥 목재 |
| leaf_atlas.png | Poly Haven `jacaranda_tree` leaves diffuse (https://polyhaven.com/a/jacaranda_tree) 1K → 512px RGBA(휘도→알파) | alpha-cut | 가로수 잎 카드(울창한 수관) |

## 3D 모델 (`assets/models/lamp/`, Poly Haven, CC0 1.0)
- `street_lamp_01.gltf` + `street_lamp_01.bin` + `textures/*` — Poly Haven `street_lamp_01` (https://polyhaven.com/a/street_lamp_01) 1K GLTF
  - 텍스처는 512px JPEG로 최적화. GLTFLoader로 로드해 출발점 도로변에 4개 배치.

## 자체 제작(런타임 번들)
- `lib/three.min.js` — three.js r170 (MIT)
- `lib/three-addons.js` — three.js r170 examples/jsm (MIT): EffectComposer, RenderPass, ShaderPass, UnrealBloomPass, OutputPass, RGBELoader, GLTFLoader, CopyShader 등 ESM import/export를 전역 THREE용으로 합쳐 로컬 번들
- 스카이 돔·God Rays·컬러 그레이드 셰이더, 포스트프로세싱 파이프라인, HUD, 라이더/백팩 디테일, 절차적 건물·간판·차량 모델은 게임 코드 내 자체 제작.

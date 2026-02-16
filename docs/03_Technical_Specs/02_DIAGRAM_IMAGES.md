# 02_DIAGRAM_IMAGES: 다이어그램 이미지 및 Cloudinary

> Created: 2026-02-15 22:00
> Last Updated: 2026-02-15 22:30
> Status: Draft

---

**이미지 추출 및 업로드**: PDF에서 Figure 이미지를 뽑으려면 `web`에서 `npm run ingest:extract-diagrams`를 실행하세요 (PDF 경로는 parse-pdf와 동일한 `../data/` 내 파일). 추출된 파일은 `public/diagrams/`에 `figure-X-Y.png` 또는 `.jpg`로 저장됩니다. 이어서 `npm run ingest:upload-diagrams`를 실행하면 Cloudinary에 업로드되고 DB가 갱신됩니다.

---

## 1. 왜 그림이 안 보이는가 (404)

- **Phase 1**에서 구현된 것은 **다이어그램 메타데이터**만입니다.
  - `catalog-diagrams.ts`: 본문 텍스트에서 "Figure X-Y" 패턴을 찾아 **캡션·페이지·청크 ID**만 수집해 `.data/diagram-catalog.json` 생성.
  - **PDF에서 이미지 바이너리를 추출하는 단계는 없습니다.**
- `seed-diagrams.ts`는 이 카탈로그를 DB에 넣을 때 `image_url`을 **로컬 경로**로 저장합니다.
  - 예: `/diagrams/figure-4-4.png`, `/diagrams/figure-7-3.png`
- **추출 스크립트 실행 전에는** `web/public/diagrams/`에 실제 PNG 파일이 없고 (폴더만 있거나 `.gitkeep`만 존재), 추출 후에는 figure-X-Y.png 등이 채워짐.
- 따라서 브라우저가 `GET /diagrams/figure-4-4.png` 등을 요청하면 **404**가 나고, Next.js Image는 "The requested resource isn't a valid image"를 로그합니다.

**정리**: DB에는 "Figure 4-4, 7-3 등이 있다"는 **정보**만 있고, **실제 이미지 파일은 아직 없는 상태**가 맞습니다.

---

## 2. 대응 방안

### 2.1. 로컬 파일로 채우기

- PDF에서 Figure 이미지를 수동/스크립트로 추출해 `web/public/diagrams/figure-X-Y.png` 형식으로 저장.
- 별도 구현이 필요하며, PDF 이미지 추출 라이브러리(pdf-lib, pdfjs 등)로 페이지별 이미지 추출 후 매핑해야 함.

### 2.2. Cloudinary 사용 (권장)

- 이미지를 **Cloudinary**에 업로드하고, DB의 `image_url`을 Cloudinary URL로 바꾸면 됩니다.
- **Next.js**: `next.config.ts`에 `res.cloudinary.com`용 `remotePatterns`가 추가되어 있어, `next/image`로 Cloudinary URL 사용 가능.
- **환경 변수**: `.env.example`에 `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` 예시가 있음 (필요 시 사용).

**절차 (PDF에서 추출 후 업로드)**:

1. **전제**: `ingest:parse` 및 `ingest:chunk`, `ingest:embed`, `seed-diagrams`까지 실행된 상태. PDF는 `data/Mastering Bitcoin (3rd ed.)_ P - Antonopoulos, Andreas M._6316.pdf` (프로젝트 루트 기준 `data/` 폴더)에 있어야 함.
2. **추출**: `web` 디렉터리에서 실행.
   ```bash
   npm run ingest:extract-diagrams
   ```
   PDF의 페이지별 임베디드 이미지를 DB의 `diagrams` 순서(pageNumber + figureId)에 맞춰 `public/diagrams/figure-X-Y.png` 또는 `.jpg`로 저장한다.
3. **업로드**: 동일하게 `web`에서 실행.
   ```bash
   npm run ingest:upload-diagrams
   ```
   `public/diagrams/`의 figure 이미지를 Cloudinary 폴더 `mastering-bitcoin/diagrams`에 업로드하고, DB의 `diagrams.image_url`을 Cloudinary URL로 갱신한다.

**수동 업로드 시**:

- Cloudinary 대시보드에서 직접 업로드한 경우, 각 이미지의 고정 URL을 DB `diagrams.image_url`에 반영하면 된다.

---

## 3. UI 동작

- `DiagramView`는 이미지 로드 실패 시(404 등) `onError`로 **placeholder**(이미지 없음 안내 + 경로 표시)를 보여주도록 되어 있음.
- 따라서 이미지 파일이 없어도 화면이 깨지지 않고, "Diagram not yet extracted" 등으로 표시됨.

---

## 4. 관련 파일

- `web/scripts/catalog-diagrams.ts`: Figure 메타데이터 수집.
- `web/scripts/seed-diagrams.ts`: DB 시딩, `imageUrl` 값 설정.
- `web/public/diagrams/`: 로컬 이미지 위치 (현재 비어 있음).
## 5. Related Documents
- **Technical_Specs**: [01_ARCHITECTURE.md](./01_ARCHITECTURE.md) - DB 스키마 및 미디어 저장소 구조
- **Logic_Progress**: [01_BACKLOG.md](../04_Logic_Progress/01_BACKLOG.md) - 인제스션 및 이미지 처리 작업 현황

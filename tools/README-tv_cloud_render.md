# tv_cloud_render.py

Render templateviral.web.id templates through the site's own cloud render API (worker `vast-render-prod`) from the local host. No local rendering, no Playwright UI, no admin routes.

- Template info: `python3 tv_cloud_render.py 111 --template-info`
- Stock render: `python3 tv_cloud_render.py 111 out.mp4 --fps 60 --size 1080x1920`
- Custom slots: `--slot KEY=PATH` (KEY from `--template-info`, e.g. `data/templates/111/media/slot-1.jpg=foto.jpg`); `--text KEY=TEXT` for text slots.
- Auto bitrates derived from width/height/fps (CapCut scale factors: 5.3 Mbps @1080, capped 18 Mbps); `--bitrate B` overrides.

Endpoints used: `POST /api/render/jobs`, `GET /api/render/jobs/<id>`, `POST /api/render/blobs/check`, `GET /api/render/blobs/<sha>/part`, `PUT /api/render/blobs/<sha>?offset=&total=`, `GET /api/render/jobs/<id>/result`.

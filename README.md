# Holo Card

เปลี่ยนตั๋วงานของคุณให้เป็นการ์ดโฮโลแกรมที่เก็บความทรงจำได้
Turn your event ticket into a holographic keepsake.

สร้างขึ้นเพื่อแฟน ๆ ที่จะไปงาน VCT Pacific Kickoff 2027 ที่กรุงเทพฯ และใช้กับตั๋วงานอีเวนต์อื่นได้
Made for fans heading to VCT Pacific Kickoff 2027 in Bangkok, and for other event tickets too.

**ที่มาของโปรเจกต์ / Why this exists**

ตั๋วงานแข่งเกมที่เคยเห็นดูธรรมดาเกินไป ใช้กับงานไหนก็ได้ ผมจึงอยากทำตั๋วที่มีกลิ่นอายของ VCT Kickoff และเป็นมากกว่าบัตรเข้างาน คือเป็นความทรงจำที่เก็บสะสมไว้ได้
The tournament tickets I'd seen felt generic, like they could belong to any event. I wanted to make one that feels like VCT Kickoff, and that's more than an entry pass: a memory you can keep and collect.

## Features / ฟีเจอร์

- อ่านตั๋วจากรูป: OCR ภาษาไทยและอังกฤษ พร้อมครอป QR และแก้ข้อความบนการ์ดได้ / Read tickets from images: Thai & English OCR with QR crop and editable card text
- การ์ด 3D โฮโลแกรม: เอียงด้วยเมาส์ นิ้ว ปุ่มลูกศร หรือเซนเซอร์มือถือ และพลิกดูด้านหลังได้ / 3D holographic card: tilt with mouse, touch, arrow keys, or phone sensor, and flip to the back
- เชียร์ทีมโปรด: ทีม VCT Pacific พร้อม Fnatic และ Sentinels มีสีการ์ดตามทีม / Cheer your team: VCT Pacific teams plus Fnatic and Sentinels with team-colored cards
- แต่งการ์ด: ธีมสีโฮโล สีพื้นหลัง และสีตัวอักษร / Customize: holo color themes, background, and text colors
- Memory note: บันทึกความทรงจำไว้หลังการ์ด พร้อมภาพตัวละคร / Memory note on the back with character artwork
- Export PNG: รวมหน้าและหลัง เลือกซ่อน QR และรหัสตั๋วก่อนแชร์ได้ / Export PNG with both sides, hide QR and ticket ID before sharing
- ภาษา: ไทย / English / Languages: Thai / English

## วิธีใช้ / Usage

1. อัปโหลดรูปตั๋ว / Upload a ticket image
2. ตรวจและแก้ข้อความที่อ่านได้ / Review and edit the detected text
3. เลือกทีมและสี แล้วเขียน memory note / Pick a team and colors, then write a memory note
4. Export เป็นรูป โดยเปิดตัวเลือกซ่อนข้อมูลก่อนแชร์ / Export as PNG with the hide-data option on before sharing

## ความเป็นส่วนตัว / Privacy

- รูปตั๋วประมวลผลในเบราว์เซอร์ ไม่ได้อัปโหลดขึ้น server / Ticket images are processed in your browser and never uploaded to a server
- Google Analytics โหลดเมื่อผู้ใช้ยินยอมเท่านั้น และ event ไม่ส่งข้อมูลตั๋ว / Google Analytics loads only with consent, and events never include ticket data

## Tech stack

React 19, TypeScript, Vite, Tesseract.js, jsQR, html-to-image

## Getting started

ต้องมี Bun และ Node.js 20.19+ หรือ 22.12+

```bash
git clone https://github.com/OranWiriya/holo-card.git
cd holo-card
bun install
bun run dev
```

| คำสั่ง | ใช้ทำอะไร |
| --- | --- |
| `bun run dev` | รัน development server |
| `bun run build` | type check และ build production |
| `bun run preview` | ดูผล build |
| `bun run lint` | ตรวจโค้ดด้วย oxlint |

## โครงสร้างหลัก / Project structure

```
src/
├── components/   # การ์ด, แผงตั้งค่า, consent banner
└── lib/          # OCR, export, ธีมสี, ทีม, i18n, analytics
```

## Disclaimer / ข้อจำกัดความรับผิดชอบ

โปรเจกต์นี้เป็นผลงาน fan-made ไม่ได้รับการรับรองจาก Riot Games หรือทีมใด และการ์ดใช้แทนบัตรเข้างานไม่ได้ ชื่อ ภาพตัวละคร และเครื่องหมายการค้าเป็นของเจ้าของสิทธิ์ สีทีมเป็นค่าประมาณ ไม่ใช่สีทางการ
This is a fan-made project, not endorsed by Riot Games or any team, and the card is not valid for event entry. Names, character art, and trademarks belong to their owners. Team colors are approximations, not official.

## Support / สนับสนุน

ถ้าชอบโปรเจกต์แบบนี้ และอยากให้มีโปรเจกต์แบบนี้อีกเยอะ ๆ สามารถสนับสนุนได้ที่ easyDonate: https://ezdn.app/oranw
If you like projects like this and want to see more of them, you can support via easyDonate: https://ezdn.app/oranw

## License

โค้ดใช้ MIT License © 2026 Oran Wiriya ซึ่งไม่ครอบคลุมทรัพย์สินของบุคคลที่สาม
Code is under the MIT License © 2026 Oran Wiriya, which does not cover third-party assets.

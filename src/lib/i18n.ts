export const LANGUAGES = ["th", "en"] as const;

export type Language = (typeof LANGUAGES)[number];
export type TranslateParams = Record<string, string | number>;

const en = {
  uploadTicket: "Upload ticket",
  useSample: "Use sample",
  exportPng: "Export PNG",
  exportDialogTitle: "Export options",
  exportDialogDescription: "Hide sensitive content before exporting?",
  exportCensorSensitive: "Hide QR code and Ticket ID",
  cancel: "Cancel",
  options: "Options",
  closeOptions: "Close options",
  backgroundColor: "Background color",
  holoColor: "Holo Card color",
  holoInkColor: "Holo Card text color",
  inkAuto: "Auto",
  inkBlack: "Black",
  inkWhite: "White",
  colorPosition: "Color blend position",
  colorPositionAria: "Holo Card color blend position",
  resetPosition: "Reset position",
  phoneTilt: "Phone tilt",
  on: "On",
  off: "Off",
  calibrateCenter: "Calibrate center",
  language: "Language",
  switchToEnglish: "Switch to English",
  switchToThai: "Switch to Thai",
  bgAuto: "Device theme",
  bgMist: "Mist",
  bgMidnight: "Midnight",
  bgMint: "Mint",
  bgRose: "Rose",
  bgLavender: "Lavender",
  bgOcean: "Ocean blue",
  bgLime: "Lime",
  footerNote:
    "Hover over the card or drag on your phone. Upload a ticket image and the system will read the text and crop in the QR code (the sample QR will not scan).",
  securityNote:
    "Uploaded images and data are processed in your browser and are not sent to or stored on a server.",
  consentText:
    "Your experience, your choice. We use Google Analytics to understand website visits, button clicks, and card customizations. This helps us improve your experience.",
  consentAccept: "Accept",
  consentDeny: "Decline",
  consentAriaLabel: "Analytics consent",
  creditBy: "By",
  cardAriaLabel: "Holographic ticket. Use arrow keys to tilt the card.",
  ticketImageLabel: "Choose a ticket image",
  qrCodeAlt: "Ticket QR code",
  statusGyroDisabled: "Phone tilt turned off",
  statusOrientationUnsupported: "This device does not support Device Orientation",
  statusGyroDenied: "Permission to use the tilt sensor was not granted",
  statusGyroEnabled: "Phone tilt turned on",
  statusGyroCalibrated: "Center point calibrated",
  statusCroppingQr: "Cropping QR code…",
  statusQrCropped: "QR code cropped into the card",
  statusQrNotFound: "No QR code found (keeping the existing QR)",
  statusReadingText: "Reading text…",
  statusFieldsRead: "Read {count} fields. Check them before use",
  statusOcrFailed: "Could not read text from the image",
  statusOcrSkipped: "Skipped reading text because permission was not granted",
  statusOcrRetry: "Text reading failed. Try again",
  statusImageOpenFailed: "Could not open this image. Try a PNG or JPG file",
  statusExportStarted: "Creating PNG file…",
  statusExportSuccess: "PNG exported successfully",
  statusExportFailed: "PNG export failed. Try again",
} as const;

export type MessageKey = keyof typeof en;
export type Translate = (key: MessageKey, params?: TranslateParams) => string;

const th: Record<MessageKey, string> = {
  uploadTicket: "อัปโหลดตั๋ว",
  useSample: "ใช้ตัวอย่าง",
  exportPng: "ส่งออก PNG",
  exportDialogTitle: "ตัวเลือกการส่งออก",
  exportDialogDescription: "ต้องการซ่อนข้อมูลละเอียดอ่อนก่อนส่งออกไหม",
  exportCensorSensitive: "ซ่อน QR code และ Ticket ID",
  cancel: "ยกเลิก",
  options: "ตัวเลือก",
  closeOptions: "ปิดตัวเลือก",
  backgroundColor: "สีพื้นหลัง",
  holoColor: "สี Holo Card",
  holoInkColor: "สีตัวอักษรบน Holo Card",
  inkAuto: "อัตโนมัติ",
  inkBlack: "ดำ",
  inkWhite: "ขาว",
  colorPosition: "ตำแหน่งผสมสี",
  colorPositionAria: "ตำแหน่งผสมสีของ Holo Card",
  resetPosition: "รีเซ็ตตำแหน่ง",
  phoneTilt: "การเอียงด้วยมือถือ",
  on: "เปิดอยู่",
  off: "ปิดอยู่",
  calibrateCenter: "ตั้งจุดศูนย์กลาง",
  language: "ภาษา",
  switchToEnglish: "สลับเป็นภาษาอังกฤษ",
  switchToThai: "สลับเป็นภาษาไทย",
  bgAuto: "ตามธีมเครื่อง",
  bgMist: "มีสต์",
  bgMidnight: "มิดไนต์",
  bgMint: "มินต์",
  bgRose: "โรส",
  bgLavender: "ลาเวนเดอร์",
  bgOcean: "โอเชียนบลู",
  bgLime: "ไลม์",
  footerNote:
    "เลื่อนเมาส์ผ่านการ์ด หรือลากนิ้วบนมือถือ อัปโหลดรูปตั๋วแล้วระบบจะอ่านข้อความและตัด QR มาใส่ให้ (QR ตัวอย่างสแกนไม่ได้)",
  securityNote:
    "รูปและข้อมูลที่อัปโหลดจะประมวลผลในเบราว์เซอร์ ไม่ถูกส่งหรือจัดเก็บบนเซิร์ฟเวอร์",
  consentText:
    "ประสบการณ์ของคุณ คุณเป็นคนเลือก เราใช้ Google Analytics เพื่อเข้าใจการเข้าชมเว็บไซต์ การคลิกปุ่ม และการปรับแต่งการ์ด ช่วยให้เราปรับปรุงประสบการณ์ของคุณให้ดียิ่งขึ้น",
  consentAccept: "ยอมรับ",
  consentDeny: "ไม่ยินยอม",
  consentAriaLabel: "ความยินยอมการวัดผล",
  creditBy: "โดย",
  cardAriaLabel: "ตั๋วโฮโลแกรม ใช้ลูกศรเพื่อเอียงการ์ด",
  ticketImageLabel: "เลือกรูปตั๋ว",
  qrCodeAlt: "QR code ของตั๋ว",
  statusGyroDisabled: "ปิดการเอียงด้วยเซ็นเซอร์มือถือแล้ว",
  statusOrientationUnsupported: "อุปกรณ์นี้ไม่รองรับ Device Orientation",
  statusGyroDenied: "ไม่ได้รับอนุญาตให้ใช้เซ็นเซอร์การเอียง",
  statusGyroEnabled: "เปิดการเอียงด้วยเซ็นเซอร์มือถือแล้ว",
  statusGyroCalibrated: "ปรับจุดศูนย์กลางการเอียงแล้ว",
  statusCroppingQr: "กำลังตัด QR…",
  statusQrCropped: "ตัด QR ใส่การ์ดแล้ว",
  statusQrNotFound: "ไม่พบ QR ในรูป (คง QR เดิมไว้)",
  statusReadingText: "กำลังอ่านข้อความ…",
  statusFieldsRead:
    "อ่านข้อความได้ {count} ฟิลด์ ตรวจความถูกต้องอีกครั้งก่อนใช้งาน",
  statusOcrFailed: "อ่านข้อความจากรูปไม่ได้",
  statusOcrSkipped: "ข้ามการอ่านข้อความ เพราะไม่ได้อนุญาต",
  statusOcrRetry: "อ่านข้อความไม่สำเร็จ ลองใหม่อีกครั้ง",
  statusImageOpenFailed: "เปิดรูปนี้ไม่ได้ ลองไฟล์ PNG หรือ JPG",
  statusExportStarted: "กำลังสร้างไฟล์ PNG…",
  statusExportSuccess: "ส่งออก PNG เรียบร้อยแล้ว",
  statusExportFailed: "ส่งออก PNG ไม่สำเร็จ ลองใหม่อีกครั้ง",
};

const dictionaries: Record<Language, Record<MessageKey, string>> = { en, th };

export function translate(
  language: Language,
  key: MessageKey,
  params?: TranslateParams,
): string {
  let text = dictionaries[language][key];
  for (const [name, value] of Object.entries(params ?? {})) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

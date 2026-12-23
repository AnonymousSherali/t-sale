# T-Sale

Do'kon uchun boshqaruv paneli: mahsulotlar, ombor qoldig'i va buyurtmalar. Next.js, MongoDB va Google orqali kirish asosida.

## Imkoniyatlar

- **Bosh sahifa:** oxirgi 14 kunlik savdo grafigi, buyurtmalar holati, tugagan va kam qolgan mahsulotlar.
- **Mahsulotlar:** qidiruv (nomi yoki SKU), kategoriya va qoldiq filtri, tartiblash, rasm yuklash.
- **Buyurtmalar:** yaratish, qidiruv, holatini o'zgartirish. Qoldiq avtomatik hisoblanadi.
- **Excel:** `.xlsx`/`.csv` dan import (avval tekshiruv, keyin saqlash) va filtr bo'yicha eksport.
- **Sozlamalar:** do'kon nomi, valyuta belgisi, "kam qolgan" chegarasi.
- Telefon va kompyuterda ishlaydi, klaviatura bilan boshqariladi.

## Ishga tushirish

Node.js 20.19 yoki undan yangi versiyasi va MongoDB kerak.

```bash
git clone https://github.com/AnonymousSherali/t-sale.git
cd t-sale
yarn install
cp .env.example .env   # va qiymatlarni to'ldiring
yarn dev
```

Panel [http://localhost:3000](http://localhost:3000) da ochiladi.

### Muhit o'zgaruvchilari

| O'zgaruvchi | Vazifasi |
|---|---|
| `MONGODB_URI` | MongoDB ulanish manzili ([Atlas](https://cloud.mongodb.com/): Connect > Drivers) |
| `GOOGLE_ID`, `GOOGLE_SECRET` | [Google Cloud](https://console.cloud.google.com/) > Credentials > OAuth client ID |
| `NEXTAUTH_URL` | Sayt manzili, masalan `https://panel.example.uz` |
| `NEXTAUTH_SECRET` | Sessiya kaliti: `openssl rand -base64 32` |
| `ADMIN_EMAILS` | Kirishi mumkin bo'lgan Google akkauntlar, vergul bilan |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Rasm yuklash uchun ([Cloudinary](https://cloudinary.com/)). Bo'sh bo'lsa, faqat rasm yuklash ishlamaydi |

Google'da **Authorized redirect URI** sifatida `<NEXTAUTH_URL>/api/auth/callback/google` ni kiriting.

> Production'da `ADMIN_EMAILS` bo'sh bo'lsa, hech kim kira olmaydi. Development'da bo'sh bo'lsa, har qanday Google akkaunt kiradi.

## Qoldiq qanday hisoblanadi

| Amal | Ombor |
|---|---|
| Buyurtma yaratildi | kamayadi; yetarli bo'lmasa, buyurtma yaratilmaydi |
| "Bekor qilindi" ga o'tdi | qaytadi |
| Bekor qilingan buyurtma qayta faollashdi | yana kamayadi |
| Buyurtma o'chirildi | qaytadi; yetkazilgan yoki bekor qilingan bo'lsa, o'zgarmaydi |

## Excel fayl

Birinchi qatorda ustun nomlari turadi. **Nomi** va **Narxi** shart; Kategoriya, Tavsif, Miqdor, SKU, Rasmlar ixtiyoriy. Inglizcha nomlar (`Title`, `Price`, `Stock`) ham o'qiladi. Rasmlar `https://` havolalar, vergul bilan. Cheklov: 5MB, 2000 qator.

Eksport qilingan faylni tahrirlab, yangi mahsulotlar sifatida import qilish mumkin. Import mavjud mahsulotni yangilamaydi: bazadagi SKU takrorlansa, qator o'tkazib yuboriladi.

## Buyruqlar

```bash
yarn dev     # ishlab chiqish
yarn test    # avtomatik testlar (bazasiz ishlaydi)
yarn lint    # kod tekshiruvi
yarn build   # production build
yarn start   # production server
```

## Tuzilishi

```
components/   umumiy interfeys (ui.js: tugma, maydon, oyna), Layout, formalar
lib/          biznes mantiq
  apiHelpers.js   adminRoute: har bir API uchun ruxsat, baza va xatolar
  orders.js       ombor band qilish va qaytarish, buyurtma raqami
  stats.js        bosh sahifa hisob-kitobi
  productImport.js  Excel qatorlarini tekshirish
models/       Mongoose modellari
pages/        sahifalar va pages/api
tests/        testlar
```

Yangi API yozganda uni `adminRoute({ GET: ... })` bilan o'rang: shunda ruxsat tekshiruvi unutilmaydi.

## API

Hammasi admin sessiyasini talab qiladi va `{ success, data }` yoki `{ success: false, error }` qaytaradi.

| Manzil | Usullar |
|---|---|
| `/api/products` | `GET` (`page`, `limit`, `search`, `category`, `stock=low\|out`, `sortBy`), `POST` |
| `/api/products/:id` | `GET`, `PUT`, `DELETE` |
| `/api/products/import` | `GET` namuna fayl, `POST` (`dryRun=true` faqat tekshiradi) |
| `/api/products/export` | `GET` |
| `/api/orders` | `GET` (`page`, `limit`, `search`, `status`), `POST` |
| `/api/orders/:id` | `GET`, `PUT`, `DELETE` |
| `/api/orders/export` | `GET` |
| `/api/stats`, `/api/settings`, `/api/upload` | `GET`; `GET`, `PUT`; `POST` |

## Deploy (Vercel)

1. Repozitoriyni Vercel'ga ulang va yuqoridagi o'zgaruvchilarni kiriting.
2. Google OAuth'ga production manzilining redirect URI'sini qo'shing.
3. Deploy qiling, kirib, bitta sinov buyurtmasini yarating.

## Muammolar

- **"Ruxsat berilmagan":** email `ADMIN_EMAILS` da borligini tekshiring va qayta deploy qiling.
- **"Serverda xatolik yuz berdi":** batafsil sabab server logida. Ko'pincha `MONGODB_URI` noto'g'ri yoki Atlas'da server IP manziliga ruxsat berilmagan.
- **Kirish ishlamayapti:** `NEXTAUTH_SECRET`, `NEXTAUTH_URL` va Google redirect URI'ni tekshiring.

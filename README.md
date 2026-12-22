# CRM Agent

مساعد ذكي لفريق الدعم: تسأله عن التذاكر والعملاء، فيقرا البيانات من PostgreSQL ويرد. ولو طلبت تعديل، بيجهزه ويستنى تأكيدك.

**الحالة:** واجهة للموظف (مساعد وتذاكر وسجل)، وواجهة للعميل (شكوى ومتابعة). كله بيشتغل على `127.0.0.1` بس، والحسابات التجريبية باسوردها معروف، فما ترفعوش على الإنترنت زي ما هو.

## التشغيل

محتاج Docker Desktop و Node.js 22.18 أو أحدث (أو 24.11 أو أحدث).

من الفولدر الرئيسي:

```
docker compose up -d
cd backend
copy .env.example .env
```

اعمل مفتاح مجاني من https://console.groq.com/keys وحطه في `OPENAI_API_KEY` جوه `backend/.env`. وللـ `JWT_SECRET` شغّل الأمر ده، والصق السطر اللي يطلع في نفس الملف:

```
node -e "console.log('JWT_SECRET=' + crypto.randomUUID() + crypto.randomUUID())"
```

وبعدين:

```
npm install
npm run db:deploy
npm run db:seed
npm run start:dev
```

وفي terminal تاني، من الفولدر الرئيسي:

```
cd frontend
npm install
npm run dev
```

افتح http://127.0.0.1:3000 وادخل بأي حساب من اللي تحت.

لو عايز تجرب الـ API من غير الواجهة: `backend/requests.http` في VS Code بإضافة REST Client.

## الحسابات التجريبية

الباسورد للكل: `demo1234`

| الإيميل | الصلاحية | يقدر يعدّل إيه |
|---|---|---|
| sara@example.com | AGENT | تذاكره بس، ويستلم لنفسه تذكرة محدش ماسكها |
| omar@example.com | AGENT | نفس الكلام |
| admin@example.com | ADMIN | أي تذكرة |

الكل يقدر يقرا كل التذاكر. القواعد كلها في `src/actions/permissions.ts`.

## الـ API

كله محتاج `Authorization: Bearer <accessToken>` ما عدا الـ login و `/support`. الجلسة مدتها 8 ساعات.

| الطلب | بيعمل إيه |
|---|---|
| `POST /auth/login` | يرجع `accessToken` |
| `POST /support/tickets` | عميل يبعت شكوى، ويرجعله `code`. 5 في الساعة |
| `GET /support/tickets/:code` | العميل يتابع شكوته |
| `GET /auth/me` | إنت مين |
| `POST /agent/chat` | كلم الـ agent |
| `GET /conversations` و `GET /conversations/:sessionId` | محادثاتي، وتفاصيل واحدة |
| `GET /tickets?status=OPEN` | التذاكر |
| `GET /logs?status=FAILED` | السجل. الموظف بيشوف أسئلته بس، والـ admin الكل |
| `GET /actions` | التعديلات اللي مستنية تأكيدك |
| `POST /actions/:id/confirm` | نفّذ التعديل |
| `POST /actions/:id/cancel` | الغيه |

## ناحية العميل

- http://127.0.0.1:3000/support يبعت منها شكوى.
- http://127.0.0.1:3000/support/track يتابعها بالكود.

الشكوى بتتحول لصف في `Ticket` حالته `OPEN` ومن غير موظف. لو الإيميل موجود في `Customer` بتتربط بيه، ولو جديد بيتضاف. الإيميل مش متأكد منه، فالفورم عمره ما بيغير بيانات عميل موجود.

حد الإرسال بيتصفّر لما تعيد تشغيل الـ backend. ولأن الطلبات كلها بتوصل للـ backend من سيرفر Next، الحد ده وحد الـ login مشتركين بين كل الناس. ده مناسب لجهازك، ولازم يتغير قبل النشر.

## التعديل بتأكيد

1. تطلب من الـ agent "اقفل تذكرة 1".
2. الـ tool تراجع صلاحيتك وتسجل صف في `PendingAction`. التذكرة لسه ما اتغيرتش.
3. الرد فيه `pendingActions` ومعاه `id`.
4. إنت تبعت confirm. السيرفر يراجع الصلاحية تاني، ويتأكد إن محدش غيّر التذكرة، وبعدها ينفذ.

الموديل مالوش أي tool بتنفذ، فمهما اتقاله مش هيقدر يعدّل لوحده. التعديل بينتهي بعد 10 دقايق.

## الواجهة

```
المتصفح  ->  سيرفر Next (127.0.0.1:3000)  ->  الـ backend (127.0.0.1:4000)
```

- الـ token محفوظ في cookie من نوع httpOnly، فالـ JavaScript في المتصفح ما يقدرش يقراه.
- الصفحات بتقرا البيانات من جوه السيرفر: `src/lib/backend.ts`.
- الموظف من المتصفح بيبعت 3 طلبات بس (شات، تأكيد، إلغاء) عن طريق `src/app/api/backend`، والعميل طلب واحد عن طريق `src/app/api/support`.
- أهم ملفين: `src/components/chat.tsx` و `src/components/action-slip.tsx`.
- لو الـ backend على عنوان تاني، حط `BACKEND_URL` في `frontend/.env.local`.

## السجل

كل سؤال بيتسجل في جدول `AgentRun` حتى لو فشل: الـ tools اللي اتنادت، ومدخلاتها، ونتيجتها (أول 2000 حرف)، والوقت، والـ tokens. الجدول فيه بيانات عملاء، فلو المشروع هيتستخدم فعلًا لازم تحدد مدة ويتمسح بعدها.

## الطلب ماشي إزاي؟

```
POST /agent/chat
  auth.guard            يتأكد إنت مين
  agent.controller      يراجع المدخلات
  agent.service         الـ loop
    memory.service      يجيب المحادثة القديمة
    llm.service         يختار skill مرة واحدة
    [ يتكرر 6 مرات بالكتير ]
      llm.service       الموديل يرد، أو يطلب tool
      tool-registry     إحنا ننفذ الـ tool ونرجعله النتيجة
    memory.service      يحفظ الكل مرة واحدة
```

اقرا الكود بالترتيب ده: `agent.service.ts`، `tool-registry.service.ts`، `tool.ts`، `llm.service.ts`، `memory.service.ts`.

الـ `steps` في الرد بتوريك الـ agent نادى أنهي tool وبأنهي مدخلات.

## إضافات

- **Tool جديدة:** ضيف `defineTool` في `src/tools/tool-registry.service.ts`.
- **Tool بتعدّل:** ضيف نوعها في `action-payload.ts`، وقاعدتها في `permissions.ts`، وتنفيذها في `actions.service.ts`.
- **Skill جديدة:** ضيف ملف `.md` في `backend/skills` وفوقه `name` و `description`، وأعد التشغيل.

## الاختبارات

```
npm test            من غير DB ومن غير OpenAI
npm run test:e2e    محتاج الـ DB شغالة. بيعمل بيانات خاصة بيه وبيمسحها
```

الاتنين بيستخدموا موديل وهمي، فمفيش تكلفة.

## ملاحظات

- بيانات التذاكر اللي الـ agent بيقراها بتتبعت لمزود الموديل (Groq أو OpenAI). استخدم بيانات تجريبية في التطوير.
- المزود والموديل بيتغيروا من `OPENAI_BASE_URL` و `OPENAI_MODEL`. غيّر المفتاح معاهم، وابدأ محادثة جديدة.
- الموديل لازم يدعم tools و structured outputs و reasoning effort بقيمة `low` (ومع OpenAI كمان `none`).
- `npm run db:studio` بيفتح الجداول في المتصفح.

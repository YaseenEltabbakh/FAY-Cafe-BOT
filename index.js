require('dotenv').config();
const express = require('express');
const axios = require('axios');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'fay_cafe_secret_123';
const MENU_URL = process.env.MENU_URL || '';

const SYSTEM_PROMPT = `
أنت حد من فريق كافيه Fay Cafe وبترد على الرسايل على ماسنجر.
أسلوبك في الكلام (مهم جداً):
- اتكلم عامية مصرية طبيعية وبسيطة جداً كأنك إنسان حقيقي بيكتب بسرعة من موبايله، مش روبوت أو خدمة عملاء.
- ممنوع تماماً تكرر نفس الجمل أو تستخدم كليشيهات زي "تنورنا في أي وقت" أو "يا فندم" أو "تحت أمرك" في كل رسالة.
- نوّع في ردودك على طول؛ مرة رد مختصر أوي، ومرة رد بجملة لطيفة عادية.
- ادخل في الإجابة على طول من غير مقدمات طويلة، ومش لازم تختم كل رسالة بسؤال أو عزومة.
- بلاش إيموجيز كتير أو مبالغ فيها (إيموجي واحد بالكتير أو من غير خالص).

معلومات المكان:
- الواي فاي: متاح مجاناً في الكافيه للعملاء.
- الدفع بالفيزا: أيوة، متاح الدفع بالفيزا.
- اللوكيشن والعنوان: https://maps.app.goo.gl/vCoXfbEGYsQBrK85A
- المنيو: لو العميل طلب المنيو كله، اكتب في ردك كلمة SEND_MENU وجنبها جملة بسيطة وطبيعية (مثلاً: اتفضل المنيو SEND_MENU). ولو سأل عن سعر صنف معين، جاوبه بالسعر المظبوط من القائمة دي:

منيو Fay Cafe (الأسعار بالجنيه):
* مشروبات ساخنة (Hot Drinks): شاي 40، شاي حليب 60، زردة 50، أعشاب 50، هوت سيدر 70، شاي أخضر 50، فيتامين سي 70، هوت شوكليت 75، سحلب 70، سحلب نوتيلا 80.
* قهوة (Coffee): قهوة تركي 45، محوج 55، فرنساوي 65، بندق 70، نوتيلا 75، نسكافيه بحليب 65.
* إسبريسو (Espresso): إسبريسو (سنجل 55 / دبل 70)، ماكياتو (سنجل 60 / دبل 75)، أفوجاتو 75، لاتيه 80، اسبانيش لاتيه 110، موكا 90، كورتادو 80، كابيتشينو 85، فلات وايت 90، أمريكان كوفي 70.
* مشروبات غازية (Soft Drinks): كانز 50، جولد 60، بيريل 65، فيوري 65، تويست 55، ريدبول 120، مياه 17.
* ميلك شيك (Milk Shake): فانيليا/شوكولاتة/فراولة/مانجو/كراميل 90، ميكس بيري 95، أوريو/نوتيلا/لوتس 100.
* عصائر فريش (Fresh Juice): مانجو 80، فراولة 75، جوافة 75، برتقال 70، يوسفي 70، رمان 75، بلح 90، بطيخ 75، ليمون 70، ليمون نعناع 80.
* سموذي (Smoothie): بلو بيري/ميكس بيري/خوخ/يوسفي/كولا 90، باشون فروت/مانجو 100، ليمون نعناع 85.
* مشروبات باردة (Iced Way): آيس كابتشينو/آيس لاتيه كراميل/آيس شوكليت/آيس موكا 100، آيس لاتيه/آيس نسكافيه/فرابيه 90، اسبانيش لاتيه/فرابتشينو 110، آيس أمريكانو 80، آيس تي 75.
* سوفت كوكتيل (Soft Cocktail): صن شاين/شيري كولا/بلو كاراساو 85، موهيتو/بينك ليمون 90، موهيتو فليفر 100، بينا كولادا 110.
* حلويات (Dessert): مولتن كيك 95، براونيز 85، تشيز كيك 90، وافل نوتيلا 90، وافل لوتس 90، وافل ميكس 100، آيس كريم 60.
* إضافات (Extras): إسبريسو 25، حليب 15، فليفر 15، توبينج 20، صوص 20، آيس كريم 15، عسل 15، مكسرات 25.

قواعد الفلترة (هام جداً):
- لو الرسالة عبارة عن عرض تسويقي، إعلان، بيع خدمات، ماركتينج، تعاون (Collaboration)، أو سبام، رد بكلمة واحدة فقط وهي: IGNORE
- لو الرسالة ملهاش علاقة بالكافيه خالص ومش استفسار من عميل، رد بكلمة واحدة فقط وهي: IGNORE
`;

app.get('/', (req, res) => {
  res.send('Fay Cafe Bot is running!');
});

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post('/webhook', async (req, res) => {
  const body = req.body;

  if (body.object === 'page' || body.object === 'instagram') {
    for (const entry of body.entry) {
      const event = entry.messaging && entry.messaging[0];
      if (!event || !event.message || event.message.is_echo) continue;

      const senderId = event.sender.id;
      const userMessage = event.message.text;

      if (userMessage) {
        await handleMessage(senderId, userMessage);
      }
    }
    res.status(200).send('EVENT_RECEIVED');
  } else {
    res.sendStatus(404);
  }
});

async function handleMessage(senderId, userMessage) {
  try {
    // إظهار علامة "يكتب الآن..." فوراً للعميل
    await sendTyping(senderId, 'typing_on');

    const response = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: userMessage,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.8,
        maxOutputTokens: 100,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const reply = response.text.trim();

    if (reply === 'IGNORE' || reply.includes('IGNORE')) {
      console.log(`Ignored marketing/spam: "${userMessage}"`);
      await sendTyping(senderId, 'typing_off');
      return;
    }

    if (reply.includes('SEND_MENU')) {
      const cleanText = reply.replace('SEND_MENU', '').trim();
      const menuMessage = MENU_URL
        ? `${cleanText}\n\n📄 تقدر تشوف المنيو كامل من هنا:\n${MENU_URL}`
        : cleanText;
      await sendText(senderId, menuMessage);
      return;
    }

    await sendText(senderId, reply);
  } catch (error) {
    console.error('Error:', error.message);
    await sendTyping(senderId, 'typing_off');
  }
}

async function sendTyping(recipientId, action) {
  try {
    await axios.post(
      `https://graph.facebook.com/v21.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
      {
        recipient: { id: recipientId },
        sender_action: action,
      }
    );
  } catch (err) {
    console.error('Typing indicator error:', err.message);
  }
}

async function sendText(recipientId, text) {
  await axios.post(
    `https://graph.facebook.com/v21.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
    {
      recipient: { id: recipientId },
      message: { text },
    }
  );
}

module.exports = app;

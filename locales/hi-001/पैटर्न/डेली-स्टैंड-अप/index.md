---
title: डेली स्टैंड-अप
slug: डेली-स्टैंड-अप
category: organizational
kind: pattern
summary: हर दिन एक ही समय पर एक छोटी बैठक जहाँ टीम अपने लक्ष्य की ओर प्रगति का निरीक्षण करती है, अवरोध पहचानती है, और काम के अगले दिन की एक साथ फिर से योजना बनाती है।
aliases:
  - दैनिक स्टैंड-अप
  - डेली स्क्रम
  - दैनिक हडल
  - स्टैंड-अप बैठक
  - Daily Stand-Up
  - Daily Scrum
  - Daily huddle
  - Stand-up meeting
tags:
  - agile
  - scrum
  - extreme-programming
  - team-practices
  - coordination
related:
  - रेट्रोस्पेक्टिव
  - टाइमबॉक्सिंग
  - वर्क-इन-प्रोग्रेस-सीमा
  - यूज़र-स्टोरी
  - पेयर-प्रोग्रामिंग
  - क्रॉस-फ़ंक्शनल-टीम
  - मशरूम-मैनेजमेंट
---
# डेली स्टैंड-अप

## सारांश

दैनिक stand-up अधिकतम 15 मिनट की एक बैठक है, हर कार्य दिवस एक ही समय पर आयोजित, जहाँ काम करने वाले लोग वर्तमान लक्ष्य की ओर अपनी प्रगति देखते हैं और अगला क्या करना है इस पर सहमत होते हैं। इसका उद्देश्य साथियों के बीच समन्वय है, एक manager को रिपोर्ट करना नहीं। समस्याओं का नाम stand-up में लिया जाता है और इसके ठीक बाद उन कुछ लोगों द्वारा हल किया जाता है जिन्हें शामिल होने की ज़रूरत है।

## अन्य नाम

डेली स्क्रम (Daily Scrum, Scrum Guide का नाम); दैनिक हडल (daily huddle); [stand-up meeting](https://en.wikipedia.org/wiki/Stand-up_meeting)। नाम खड़े होने की प्रथा से आता है, जो बैठक को छोटा रखता है क्योंकि कोई लंबे समय तक खड़ा नहीं रहना चाहता।

## उद्देश्य

एक टीम को दिन-प्रतिदिन एक साझा लक्ष्य पर संरेखित रखें, अवरोधों को उनके प्रकट होने के एक दिन के भीतर सामने लाएँ, और टीम को अपने काम की बार-बार फिर से योजना बनाने दें, जितना संभव हो उतना कम समय खर्च करते हुए।

## समस्या

छह की एक टीम एक online store के लिए एक नया returns प्रवाह बना रही है। हर developer ने एक ticket चुना है और headphones लगाकर उस पर काम कर रहा है। सोमवार को, Aisha पाती हैं कि जिस refund API पर वे निर्भर हैं वह अपेक्षा से अलग मुद्रा इकाई में राशियाँ लौटाता है। वे मान लेती हैं कि platform टीम इसे ठीक करेगी और इसके इर्द-गिर्द काम करती हैं। बुधवार को, Ben label-printing screen समाप्त करते हैं और कुछ नया शुरू करते हैं, यह न जानते हुए कि Chen label प्रारूप की प्रतीक्षा में दो दिन से अटके हैं, एक प्रश्न जिसका उत्तर Ben एक मिनट में दे सकते थे। गुरुवार को manager एक status अद्यतन माँगते हैं, हर कोई chat में एक अनुच्छेद लिखता है, और कोई किसी और का नहीं पढ़ता।

शुक्रवार तक, तीन लोग ऐसे तरीकों से अवरुद्ध हैं जिन्हें एक और साथी अवरोध-मुक्त कर सकता था, दो लोगों ने एक ही helper के असंगत संस्करण बनाए हैं, और sprint लक्ष्य ख़तरे में है। किसी ने कुछ ग़लत नहीं किया। टीम के पास बस काम को एक साथ देखने का कोई नियमित क्षण नहीं था।

## संदर्भ और प्रभावी कारक

- **समस्याएँ उस दिन सबसे सस्ती हैं जिस दिन वे प्रकट होती हैं।** पहले दिन पाया एक अवरोध एक घंटा खर्च करता है; चौथे दिन पाया, यह पुनरावृत्ति खर्च करता है।
- **टीमें केवल तब स्व-संगठित होती हैं जब वे एक तस्वीर साझा करती हैं।** यह तय करने के लिए कि कौन क्या उठाए, हर किसी को पूरा board देखना होगा।
- **बैठकें महँगी हैं।** 30 मिनट के लिए छह लोग प्रति दिन तीन व्यक्ति-घंटे हैं, प्रति सप्ताह लगभग दो दिन।
- **बाधाएँ focus तोड़ती हैं।** एक सुबह के बीच में एक बैठक इसे दो छोटे, कम उपयोगी खंडों में बाँटती है।
- **status reporting सहयोग को बाहर धकेलती है।** जब लोग एक manager से बोलते हैं, वे मदद माँगने के बजाय अपने समय को उचित ठहराते हैं।
- **remote और वितरित टीमें परिवेशी जागरूकता खो देती हैं।** एक साझा कमरे के बिना, कोई नहीं सुनता कि एक सहकर्मी अटका है।

## समाधान

हर कार्य दिवस एक ही समय और स्थान (या video call) पर एक छोटी, timeboxed बैठक करें, उन लोगों के लिए जो एक साझा लक्ष्य की ओर काम कर रहे हैं। इसे 15 मिनट तक रखें भले ही टीम बड़ी हो। इसे व्यक्तियों की गतिविधि पर नहीं, काम और लक्ष्य पर केंद्रित करें।

शास्त्रीय प्रारूप, शुरुआती Scrum से, हर व्यक्ति से तीन प्रश्नों का उत्तर देने को कहता है: मैंने कल क्या किया जिसने हमें लक्ष्य की ओर मदद की, मैं आज क्या करूँगा, और मेरे रास्ते में क्या है। 2020 Scrum Guide ने अनिवार्य प्रश्न हटा दिए और बस उद्देश्य बताती है: Sprint Goal की ओर प्रगति का निरीक्षण करें और योजना अनुकूलित करें। कई अनुभवी टीमें **board पर चलना** पसंद करती हैं: दाएँ हाथ के column (done के सबसे निकट) से बाईं ओर काम मदों से गुज़रें, पूछते हुए कि हर मद को आगे बढ़ने के लिए क्या चाहिए। board पर चलना ध्यान को इस पर रखने के बजाय कि हर व्यक्ति किसमें व्यस्त था, काम समाप्त करने पर रखता है, और उन मदों को उजागर करता है जिन्हें किसी ने नहीं छुआ।

प्रतिभागी हैं:

- **Developers**: लक्ष्य की ओर काम करने वाला हर कोई, एक [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/) में testers और designers सहित। वे बैठक के स्वामी हैं।
- **सुविधाकर्ता**: शुरू में अक्सर एक Scrum Master या टीम lead, बाद में घुमाया गया। इसे timebox तक रखता है और लंबी चर्चाओं को बैठक के बाद ले जाता है।
- **Board**: भौतिक या डिजिटल, हर उड़ान में मद और इसकी स्थिति दिखाता है। यह एजेंडा है।
- **पर्यवेक्षक**: product स्वामी, managers, और हितधारक सुन सकते हैं, लेकिन बैठक उनके लिए नहीं है।

सबसे उपयोगी अकेला नियम है: **अभी नाम लें, बाद में हल करें**। जब एक विषय को एक या दो वाक्यों से अधिक चाहिए, कोई कहता है “इसे बाद में लेते हैं”, और केवल शामिल लोग पीछे रुकते हैं। stand-up routing table है; अनुवर्ती बातचीतें वह जगह हैं जहाँ काम होता है।

इसकी तुलना एक [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) से करें, जो हर पुनरावृत्ति होता है और देखता है कि टीम कैसे काम करती है। stand-up केवल काम को देखता है, और केवल एक दिन आगे।

## संरचना

```mermaid
sequenceDiagram
    participant T as Team
    participant B as Board
    participant F as Facilitator
    F->>T: Start on time (15 min timebox)
    loop Each column, right to left
        T->>B: What does this item need to move?
        B-->>T: Blocked, aging, or unowned items stand out
        T->>F: "Take it after" for longer topics
    end
    F->>T: Recap the goal, blockers, and follow-ups
    Note over T: Stand-up ends
    T->>T: Small follow-up huddles with only the people involved
```

सुविधाकर्ता समय पर शुरू करता है चाहे कौन लापता हो। टीम done के सबसे निकट मदों से board पर चलती है, क्योंकि काम समाप्त करना इसे शुरू करने से अधिक मूल्यवान है। अवरुद्ध मदें, एक column में बहुत देर बैठी मदें, और बिना स्वामी वाली मदें अलग दिखती हैं और एक नामित अगला कदम पाती हैं। चर्चा की ज़रूरत वाली कोई भी चीज़ एक अनुवर्ती हडल के लिए रखी जाती है। बैठक लक्ष्य के एक छोटे पुनर्कथन के साथ समाप्त होती है और कौन किसकी मदद कर रहा है।

## उदाहरण

बैठक को स्वयं कोई कोड नहीं चाहिए, लेकिन कई टीमें इसकी तैयारी के लिए अपने tracker से एक “board walk” दृश्य उत्पन्न करती हैं। यह TypeScript script काम मदें पढ़ती है, उन्हें उस तरह क्रमबद्ध करती है जैसे एक board walk करेगा, और ध्यान के योग्य चीज़ों को उजागर करती है: अवरुद्ध मदें, टीम के सामान्य cycle time से पुरानी मदें, और अपनी [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) से ऊपर columns।

```typescript
type Column = "Ready" | "In progress" | "In review" | "Testing" | "Done";

interface WorkItem {
  key: string;
  title: string;
  column: Column;
  assignees: string[];
  enteredColumnAt: Date;
  blockedReason?: string;
}

interface BoardPolicy {
  columnOrder: Column[]; // left to right
  wipLimits: Partial<Record<Column, number>>;
  agingThresholdDays: Partial<Record<Column, number>>;
}

interface WalkLine {
  key: string;
  column: Column;
  flags: string[];
  prompt: string;
}

const DAY_MS = 86_400_000;

export function prepareBoardWalk(items: WorkItem[], policy: BoardPolicy, now = new Date()): {
  lines: WalkLine[];
  columnWarnings: string[];
} {
  const active = items.filter((i) => i.column !== "Done");
  const rightToLeft = [...policy.columnOrder].reverse();

  const columnWarnings = rightToLeft.flatMap((column) => {
    const limit = policy.wipLimits[column];
    const count = active.filter((i) => i.column === column).length;
    return limit !== undefined && count > limit
      ? [`${column} has ${count} items (limit ${limit}): who can help finish one before starting more?`]
      : [];
  });

  const lines = rightToLeft.flatMap((column) =>
    active
      .filter((i) => i.column === column)
      .sort((a, b) => a.enteredColumnAt.getTime() - b.enteredColumnAt.getTime())
      .map((item): WalkLine => {
        const flags: string[] = [];
        const ageDays = Math.floor((now.getTime() - item.enteredColumnAt.getTime()) / DAY_MS);
        const threshold = policy.agingThresholdDays[column];
        if (item.blockedReason) flags.push(`BLOCKED: ${item.blockedReason}`);
        if (threshold !== undefined && ageDays > threshold) flags.push(`AGING: ${ageDays}d in ${column}`);
        if (item.assignees.length === 0 && column !== "Ready") flags.push("NO OWNER");
        const prompt = item.blockedReason
          ? "Who can unblock this today?"
          : flags.length > 0
            ? "What is the next step, and does anyone need to pair on it?"
            : "Anything needed to move this right?";
        return { key: item.key, column, flags, prompt };
      }),
  );

  return { lines, columnWarnings };
}
```

टीम lead, या टीम chat में एक bot, stand-up से कुछ मिनट पहले इसे चलाता है:

```typescript
const now = new Date("2026-03-12T09:20:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);

const policy: BoardPolicy = {
  columnOrder: ["Ready", "In progress", "In review", "Testing", "Done"],
  wipLimits: { "In progress": 3, "In review": 2 },
  agingThresholdDays: { "In progress": 3, "In review": 1, Testing: 2 },
};

const items: WorkItem[] = [
  { key: "RET-41", title: "Print return label", column: "Testing", assignees: ["Ben"], enteredColumnAt: daysAgo(1) },
  { key: "RET-38", title: "Refund to original payment", column: "In review", assignees: ["Aisha"], enteredColumnAt: daysAgo(2) },
  { key: "RET-44", title: "Return reason picker", column: "In progress", assignees: ["Chen"], enteredColumnAt: daysAgo(4),
    blockedReason: "waiting on label format" },
  { key: "RET-45", title: "Email confirmation", column: "In progress", assignees: [], enteredColumnAt: daysAgo(1) },
  { key: "RET-46", title: "Restocking rules", column: "In progress", assignees: ["Dana"], enteredColumnAt: daysAgo(0) },
  { key: "RET-47", title: "Admin returns list", column: "In progress", assignees: ["Eli"], enteredColumnAt: daysAgo(0) },
];

const walk = prepareBoardWalk(items, policy, now);
walk.columnWarnings.forEach((w) => console.log(`! ${w}`));
for (const line of walk.lines) {
  console.log(`${line.column.padEnd(12)} ${line.key}  ${line.flags.join(", ") || "-"}  -> ${line.prompt}`);
}
// ! In progress has 4 items (limit 3): who can help finish one before starting more?
// Testing      RET-41  -  -> Anything needed to move this right?
// In review    RET-38  AGING: 2d in In review  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-44  BLOCKED: waiting on label format, AGING: 4d in In progress  -> Who can unblock this today?
// In progress  RET-45  NO OWNER  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-46  -  -> Anything needed to move this right?
// In progress  RET-47  -  -> Anything needed to move this right?
```

बैठक में, output वह काम करता है जो तीन प्रश्नों को करना था, और बेहतर। Ben देखते हैं कि Chen उस label प्रारूप पर अवरुद्ध हैं जिसे उन्होंने अभी समाप्त किया और वे ठीक बाद बात करने पर सहमत होते हैं। कोई उस समीक्षा को उठाता है जो दो दिन से प्रतीक्षा कर रही है, किसी के कुछ नया शुरू करने से पहले। बिना स्वामी वाली email मद या तो दावा की जाती है या Ready में वापस ले जाई जाती है। पूरा walk दस मिनट से कम लेता है, और किसी को कल की गतिविधि नहीं सुनानी पड़ी।

## कब उपयोग करें

- लगभग तीन से दस लोगों की एक टीम अगले दिनों या सप्ताहों के लिए एक लक्ष्य साझा करती है और एक-दूसरे के काम पर निर्भर है।
- काम मदें इतनी छोटी हैं कि एक दिन की प्रगति दृश्यमान है।
- टीम से स्व-संगठित होने की अपेक्षा है: आपस में तय करें कि आगे कौन क्या करता है।
- टीम वितरित है और एक साझा कमरे की परिवेशी जागरूकता का अभाव है।
- टीम नई है या काम अस्थिर है, इसलिए योजनाएँ रोज़ बदलती हैं।

## कब उपयोग न करें

- “टीम” असंबंधित चीज़ों पर काम करने वाले लोगों का एक समूह है। एक दैनिक बैठक केवल status वाचन उत्पन्न करेगी; एक साप्ताहिक sync या एक अतुल्यकालिक अद्यतन पर्याप्त है।
- प्रबंधन एक दैनिक status report चाहता है। एक dashboard उपयोग करें; stand-up को reporting में बदलना इसका उद्देश्य नष्ट करता है और लोगों को “कोई अवरोध नहीं” कहना सिखाता है।
- टीम पहले से निरंतर सहयोग करती है, उदाहरण के लिए [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) rotations या पूर्णकालिक mob programming में, और एक कमरे में एक board साझा करती है। एक stand-up थोड़ा जोड़ सकता है; एक छोटा आज़माएँ या इसे छोड़ दें और देखें कि कुछ छूटता है या नहीं।
- समय क्षेत्र किसी के रात में शामिल हुए बिना एक साझा slot असंभव बनाते हैं। एक अतुल्यकालिक लिखित check-in उपयोग करें, और कम बार तुल्यकालिक रूप से मिलें।
- बैठक नियमित रूप से 30 मिनट या अधिक चलती है और कोई timebox लागू नहीं करेगा। पहले उसे ठीक करें, वरना लागत लाभ से अधिक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अवरोध एक दिन के भीतर सामने आते हैं | हर दिन केंद्रित काम में बाधा डालता है, अक्सर एक बुरे समय पर |
| हर किसी को साझा लक्ष्य पर संरेखित रखता है | आसानी से एक manager को status reporting में ख़राब होता है |
| टीम को अपने काम की बार-बार फिर से योजना बनाने देता है | दैनिक लय धीमी गति वाले काम के लिए बहुत बार-बार हो सकती है |
| मदद माँगने और देने की टीम आदतें बनाता है | लंबी चर्चाएँ घुसती हैं और timebox उड़ा देती हैं |
| 15 मिनट तक रखे जाने पर कम लागत | समय क्षेत्रों में अजीब; कोई हमेशा असुविधा में होता है |

केंद्रीय तनाव संरेखण और focus के बीच है। एक दैनिक संपर्क बिंदु एक टीम को तुल्यकालित रखने का सबसे सस्ता तरीका है, और इसका हर मिनट हर किसी के ध्यान का एक मिनट है। बैठक केवल तब अपनी क़ीमत कमाती है जब यह छोटी रहे, काम पर रहे, और बाद में वास्तविक सहयोग शुरू करे। अगर लोग stand-up से कुछ भी सीखे बिना निकलते हैं जिसकी उन्हें ज़रूरत थी, तो यह तय करने से पहले कि प्रथा काम नहीं करती प्रारूप बदलें (board पर चलें, round-robin काटें)।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक ही समय, एक ही जगह, समय पर शुरू करें।** पूर्वानुमेयता लोगों को इसके इर्द-गिर्द focus समय की योजना बनाने देती है। देर से आने वाले बाद में पकड़ते हैं।
- **समय जानबूझकर चुनें।** दोपहर के भोजन से ठीक पहले या एक स्वाभाविक विराम के ठीक बाद सुबह के बीच से कम बाधा डालता है।
- **टीम से बात करें, lead से नहीं।** एक तरफ़ खड़ा एक सुविधाकर्ता, या एक घूमता सुविधाकर्ता, ऊपर रिपोर्ट करने की आदत तोड़ने में मदद करता है।
- **board पर चलें।** दाएँ से बाएँ, मद दर मद, एक [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) के साथ जो “शुरू करने से पहले समाप्त करने में मदद करें” को default बनाती है।
- **सब कुछ लंबा रखें।** अनुवर्तियों की एक दृश्यमान सूची रखें और उन्हें तुरंत बाद केवल शामिल लोगों के साथ चलाएँ।
- **हर दिन “कोई अवरोध नहीं” पर नज़र रखें।** इसका आमतौर पर मतलब है कि लोग समस्याएँ उठाने में सुरक्षित महसूस नहीं करते, या बैठक बहुत सार्वजनिक है। इसे अगले [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) में उठाएँ।
- **इसे एक [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) अनुशासन में रखें।** अगर 15 मिनट पर्याप्त नहीं, तो टीम बहुत बड़ी या मदें बहुत बड़ी हो सकती हैं; किसी एक को बाँटने पर विचार करें।
- **अतुल्यकालिक संस्करण** वितरित टीमों के लिए काम करते हैं जब लिखित अद्यतन छोटे, board मदों से बँधे, और वास्तव में पढ़े जाते हैं। वे तेज़ आगे-पीछे खो देते हैं, इसलिए उन्हें सप्ताह में कुछ बार एक live call के साथ जोड़ें।

## ज्ञात उपयोग

- स्क्रम गाइड Daily Scrum को Scrum टीम के Developers के लिए एक 15-मिनट की घटना के रूप में परिभाषित करती है।
- एक्सट्रीम प्रोग्रामिंग टीमों ने दैनिक stand-up जल्दी अपनाया, और यह अधिकांश XP और Scrum टीमों के दिन का एक मानक हिस्सा बना हुआ है।
- कानबन टीमें सामान्यतः व्यक्तियों के बजाय board और इसके प्रवाह पर केंद्रित एक दैनिक stand-up करती हैं।
- जेसन यिप का martinfowler.com पर व्यापक रूप से उद्धृत लेख कई टीमों से इकट्ठे stand-ups के पैटर्न और anti-patterns सूचीबद्ध करता है।

## संबंधित पैटर्न

- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): हर पुनरावृत्ति निरीक्षण करता है कि टीम कैसे काम करती है; stand-up हर दिन काम का निरीक्षण करता है।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): 15-मिनट की सीमा ही stand-up को सस्ता रखती है।
- [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/): board walk को “आप क्या शुरू करेंगे” के बजाय “इसे समाप्त करने में कौन मदद कर सकता है” पूछवाती है।
- [यूज़र स्टोरी](../यूज़र-स्टोरी/): छोटी stories दैनिक प्रगति को चर्चा के लिए पर्याप्त दृश्यमान बनाती हैं।
- [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/): stand-up जोड़े तय करने या घुमाने का एक स्वाभाविक क्षण है।
- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): वह टीम आकार जो कमरा छोड़े बिना अधिकांश अवरोध हल कर सकता है।
- [मशरूम मैनेजमेंट](../मशरूम-मैनेजमेंट/): सूचना-भूखा anti-pattern जिसका एक स्वस्थ stand-up प्रतिकार करता है।

## संदर्भ और आगे पढ़ने के लिए

- Ken Schwaber और Jeff Sutherland, *The Scrum Guide*, 2020। “Daily Scrum” देखें। <https://scrumguides.org/scrum-guide.html>
- Jason Yip, “It's Not Just Standing Up: Patterns for Daily Standup Meetings”, martinfowler.com, 2016। <https://martinfowler.com/articles/itsNotJustStandingUp.html>
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Ken Schwaber और Mike Beedle, *Agile Software Development with Scrum*, Prentice Hall, 2001।
- David J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010।
- Wikipedia, “Stand-up meeting”। <https://en.wikipedia.org/wiki/Stand-up_meeting>
- Wikipedia, “Scrum (software development)”। <https://en.wikipedia.org/wiki/Scrum_(software_development)>

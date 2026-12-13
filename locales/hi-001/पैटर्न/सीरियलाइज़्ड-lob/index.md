---
title: सीरियलाइज़्ड LOB
slug: सीरियलाइज़्ड-lob
category: enterprise-application
kind: pattern
summary: ऑब्जेक्ट के एक ग्राफ़ को एक अकेले बड़े ऑब्जेक्ट, टेक्स्ट या बाइनरी, में serialize करके सहेजें, जो owner की पंक्ति के एक कॉलम में संग्रहीत होता है।
aliases:
  - सीरियलाइज़्ड LOB
  - सीरियलाइज़्ड लार्ज ऑब्जेक्ट
  - JSON कॉलम
  - Serialized Large Object
  - JSON Column
  - Document Column
tags:
  - object-relational-mapping
  - persistence
  - serialization
  - relational-databases
related:
  - एम्बेडेड-वैल्यू
  - डिपेंडेंट-मैपिंग
  - फ़ॉरेन-की-मैपिंग
  - एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल
  - पॉलीग्लॉट-पर्सिस्टेंस
  - वैल्यू-ऑब्जेक्ट
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - डेटा-मैपर
---
# सीरियलाइज़्ड LOB

## सारांश

Serialized LOB ऑब्जेक्ट के एक पूरे समूह को एक डेटाबेस कॉलम में संग्रहीत करता है। एक नेस्टेड संरचना को कई टेबल में फैलाने के बजाय, mapper इसे एक अकेले बड़े ऑब्जेक्ट (LOB) में [serialize](https://en.wikipedia.org/wiki/Serialization) करता है, या तो बाइनरी (एक [BLOB](https://en.wikipedia.org/wiki/Binary_large_object)) या टेक्स्ट (एक [CLOB](https://en.wikipedia.org/wiki/Character_large_object), या आज आमतौर पर एक JSON कॉलम), और लोड पर इसे deserialize करता है। आप कहीं सरल स्कीमा और mapper के बदले में सादे SQL से संरचना के अंदर क्वेरी करने की क्षमता छोड़ देते हैं।

## अन्य नाम

सीरियलाइज़्ड लार्ज ऑब्जेक्ट। आधुनिक रिलेशनल डेटाबेस में आम रूप एक JSON कॉलम है (PostgreSQL में `jsonb`, MySQL में `JSON`), जिसे कभी-कभी दस्तावेज़ कॉलम कहा जाता है।

## उद्देश्य

एक जटिल, गहराई से नेस्टेड, या अनियमित ऑब्जेक्ट ग्राफ़ को persist करें जिसे एप्लिकेशन हमेशा एक इकाई के रूप में पढ़ता और लिखता है, उसकी हर क्लास को टेबल से मैप किए बिना।

## समस्या

एक बिज़नेस इंटेलिजेंस प्रोडक्ट हर उपयोगकर्ता को डैशबोर्ड बनाने देता है। एक डैशबोर्ड में पंक्तियाँ हैं; हर पंक्ति में पैनल हैं; हर पैनल का एक टाइप (चार्ट, टेबल, KPI टाइल, टेक्स्ट नोट) और टाइप-विशिष्ट सेटिंग्स हैं: एक चार्ट में एक मीट्रिक, एक समूहन, एक समय खिड़की, और सीरीज़ रंगों की एक सूची है; एक टेक्स्ट नोट में Markdown है; एक KPI टाइल में सीमाएँ हैं। पैनल में अंदर और पैनल वाले नेस्टेड टैब समूह हो सकते हैं। प्रोडक्ट मैनेजर हर कुछ हफ़्तों में एक नया पैनल टाइप जोड़ते हैं।

इसे टेबल में मैप करना दयनीय है। आपको `dashboard_rows`, `dashboard_panels`, टाइप-विशिष्ट सेटिंग्स संग्रहीत करने का एक तरीका (हर पैनल टाइप के लिए एक inheritance मैपिंग, या nullable कॉलम की एक विरल टेबल), नेस्टेड टैब समूहों के लिए एक स्व-संदर्भित foreign key, हर जगह क्रम कॉलम, और हर नए पैनल टाइप के लिए एक migration चाहिए। एक डैशबोर्ड लोड करने में आधा दर्जन क्वेरी या एक बड़ा join लगता है, और उसे सहेजने का मतलब एक ट्री का अंतर निकालना है।

इस बीच एप्लिकेशन डेटाबेस से पैनलों के बारे में कभी कोई प्रश्न नहीं पूछता। कोई “90 से ऊपर लाल सीमा वाली सभी KPI टाइल खोजो” नहीं चलाता। एकमात्र ऑपरेशन “डैशबोर्ड 42 लोड करो” और “डैशबोर्ड 42 सहेजो” हैं। वह सारी रिलेशनल संरचना कुछ नहीं ख़रीदेगी।

## संदर्भ और प्रभावी कारक

- **संरचना एक एंटिटी के स्वामित्व वाला एक ट्री या ग्राफ़ है।** इसके हिस्सों का owner के बाहर कोई जीवन नहीं।
- **संरचना अनियमित है और अक्सर बदलती है।** अलग नोड टाइप अलग फ़ील्ड ले जाते हैं, और नए टाइप नियमित रूप से दिखते हैं।
- **इसे पूरे के रूप में पढ़ा और लिखा जाता है।** किसी क्वेरी, रिपोर्ट, या join को इसके अंदर देखने की ज़रूरत नहीं।
- **स्कीमा migrations महँगे हैं।** टेबल-प्रति-नोड मैपिंग में हर बदलाव डेटाबेस स्कीमा को छूता है, अक्सर production में।
- **अपारदर्शी डेटा के साथ काम करना कठिन है।** LOB के अंदर के डेटा को डिफ़ॉल्ट रूप से constrain, इंडेक्स, या join नहीं किया जा सकता, और तदर्थ विश्लेषण कठिन हो जाता है।
- **serialized फ़ॉर्मेट कोड से अधिक जीते हैं।** पिछले साल के कोड द्वारा लिखे डेटा को अब भी इस साल की क्लास के साथ लोड होना चाहिए।

## समाधान

अपनी टेबल और पहचान वाली एक owner एंटिटी चुनें। उस टेबल में एक अकेला LOB कॉलम जोड़ें। सहेजने पर, owner का mapper आश्रित ग्राफ़ को उस कॉलम में serialize करता है; लोड पर, यह कॉलम पढ़ता है और ग्राफ़ फिर से बनाता है।

एक भाषा के मूल बाइनरी serialization पर एक ऐसे टेक्स्ट फ़ॉर्मेट को प्राथमिकता दें जिसे आप नियंत्रित करते हैं (आमतौर पर JSON)। टेक्स्ट डीबगिंग के समय पठनीय है, भाषा और लाइब्रेरी अपग्रेड से बचता है, और उसे समझने वाले डेटाबेस द्वारा आंशिक रूप से क्वेरी किया जा सकता है। मूल बाइनरी फ़ॉर्मेट (Java serialization, .NET `BinaryFormatter`, Python `pickle`) संग्रहीत डेटा को क्लास लेआउट से बाँधते हैं, क्लास के नाम बदलने पर टूटते हैं, और कई मामलों में अविश्वसनीय स्रोतों से deserialize करने में ख़तरनाक हैं।

serialized डेटा में एक स्पष्ट स्कीमा वर्ज़न लिखें, और पढ़ते समय पुराने वर्ज़न अपग्रेड करें। यह आपको डेटाबेस स्कीमा छुए बिना एक migration रास्ता देता है।

जिसे दूसरे ऑब्जेक्ट रेफ़र करते हैं उसे LOB के बाहर रखें। अगर एक पैनल एक सहेजी गई मीट्रिक परिभाषा को रेफ़र करता है जिसे दूसरे डैशबोर्ड भी उपयोग करते हैं, तो LOB के अंदर मीट्रिक की ID संग्रहीत करें, मीट्रिक की कॉपी नहीं। वरना आपको डुप्लिकेट डेटा मिलता है जो सिंक से बाहर बहता है, और LOB के अंदर का एक ऑब्जेक्ट कभी एक foreign key का लक्ष्य नहीं हो सकता।

प्रतिभागी:

- **Owner** (`Dashboard`), अपनी key और जिन कॉलम से आपको क्वेरी करनी है उनके साथ एक सामान्य पंक्ति में संग्रहीत एक एंटिटी।
- **Serialized ग्राफ़** (पंक्तियाँ, पैनल, सेटिंग्स), बिना persistence कोड का सादा डेटा।
- **Owner का mapper**, जो serialize, deserialize, सत्यापित, और वर्ज़न अपग्रेड करता है।

## संरचना

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    D["Dashboard<br/>id, ownerId, title"]
    L["Layout v2"]
    R1["Row"]
    P1["ChartPanel"]
    P2["KpiPanel"]
    P3["TabGroup"]
    P4["TextPanel"]
    D --> L --> R1
    R1 --> P1
    R1 --> P2
    R1 --> P3 --> P4
  end
  subgraph Row["dashboards row"]
    C["id | owner_id | title | updated_at | layout (jsonb)"]
  end
  Mapper["DashboardMapper<br/>serialize, validate, upgrade"]
  Memory -- "JSON.stringify" --> Mapper
  Mapper -- "one column" --> Row
  Row -- "parse + upgrade" --> Mapper
```

owner के क्वेरी योग्य तथ्य (owner, शीर्षक, अपडेट समय) सामान्य कॉलम में रहते हैं, क्योंकि एप्लिकेशन उनसे डैशबोर्ड सूचीबद्ध और फ़िल्टर करता है। layout नोड के नीचे सब कुछ एक कॉलम में एक JSON मान है। mapper एकमात्र जगह है जो वर्ज़न के बारे में जानती है।

## उदाहरण

layout पैनल टाइप का एक discriminated union है। mapper लोड पर संरचना सत्यापित करता है और वर्ज़न 1 layouts को, जो एक समतल पैनल सूची संग्रहीत करते थे, वर्ज़न 2 में अपग्रेड करता है, जो पैनलों को पंक्तियों में समूहित करता है।

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type Panel =
  | { kind: "chart"; metricId: string; groupBy: string; windowDays: number }
  | { kind: "kpi"; metricId: string; warnAt: number; alertAt: number }
  | { kind: "text"; markdown: string }
  | { kind: "tabs"; tabs: { title: string; panels: Panel[] }[] };

interface LayoutV2 {
  version: 2;
  rows: { heightPx: number; panels: Panel[] }[];
}

interface LayoutV1 {
  version: 1;
  panels: Panel[]; // flat list, one panel per row
}

class Dashboard {
  constructor(
    readonly id: string,
    readonly ownerId: string,
    public title: string,
    public layout: LayoutV2,
    readonly updatedAt: Date,
  ) {}

  addRow(...panels: Panel[]): void {
    this.layout = { ...this.layout, rows: [...this.layout.rows, { heightPx: 320, panels }] };
  }

  // Referenced metrics live in their own table; the LOB only holds their IDs.
  metricIds(): Set<string> {
    const ids = new Set<string>();
    const visit = (p: Panel): void => {
      if (p.kind === "chart" || p.kind === "kpi") ids.add(p.metricId);
      if (p.kind === "tabs") p.tabs.forEach((t) => t.panels.forEach(visit));
    };
    this.layout.rows.forEach((r) => r.panels.forEach(visit));
    return ids;
  }
}

function isPanel(x: unknown): x is Panel {
  if (typeof x !== "object" || x === null || !("kind" in x)) return false;
  const p = x as Record<string, unknown>;
  switch (p.kind) {
    case "chart": return typeof p.metricId === "string" && typeof p.windowDays === "number";
    case "kpi": return typeof p.metricId === "string" && typeof p.alertAt === "number";
    case "text": return typeof p.markdown === "string";
    case "tabs": return Array.isArray(p.tabs) && p.tabs.every((t: { panels?: unknown }) => Array.isArray(t.panels) && t.panels.every(isPanel));
    default: return false;
  }
}

function upgrade(raw: unknown): LayoutV2 {
  const doc = raw as { version?: number; panels?: unknown[]; rows?: { heightPx: number; panels: unknown[] }[] };
  if (doc.version === 1 && Array.isArray(doc.panels) && doc.panels.every(isPanel)) {
    return { version: 2, rows: (doc as LayoutV1).panels.map((p) => ({ heightPx: 320, panels: [p] })) };
  }
  if (doc.version === 2 && Array.isArray(doc.rows) && doc.rows.every((r) => r.panels.every(isPanel))) {
    return doc as LayoutV2;
  }
  throw new Error(`Unreadable layout version ${String(doc.version)}`);
}

type DashboardRow = { id: string; owner_id: string; title: string; layout: unknown; updated_at: Date };

class DashboardMapper {
  constructor(private readonly db: Sql) {}

  async find(id: string): Promise<Dashboard | undefined> {
    const [row] = await this.db.query<DashboardRow>(
      "SELECT id, owner_id, title, layout, updated_at FROM dashboards WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    // The driver parses jsonb for us; we still validate and upgrade it.
    return new Dashboard(row.id, row.owner_id, row.title, upgrade(row.layout), row.updated_at);
  }

  async save(d: Dashboard): Promise<Date> {
    const rows = await this.db.query<{ updated_at: Date }>(
      `UPDATE dashboards
          SET title = $2, layout = $3::jsonb, updated_at = now()
        WHERE id = $1 AND updated_at = $4
        RETURNING updated_at`,
      [d.id, d.title, JSON.stringify(d.layout), d.updatedAt],
    );
    if (rows.length === 0) throw new Error(`Dashboard ${d.id} was modified elsewhere; reload and retry`);
    return rows[0].updated_at;
  }
}

// Usage: add an on-call row to an existing dashboard.
export async function addOnCallRow(db: Sql, dashboardId: string): Promise<void> {
  const mapper = new DashboardMapper(db);
  const dashboard = await mapper.find(dashboardId);
  if (!dashboard) throw new Error(`No dashboard ${dashboardId}`);

  dashboard.addRow(
    { kind: "kpi", metricId: "open-incidents", warnAt: 3, alertAt: 5 },
    { kind: "chart", metricId: "p95-latency", groupBy: "service", windowDays: 7 },
    { kind: "text", markdown: "Escalate via the **#oncall** channel." },
  );
  await mapper.save(dashboard);
}
```

हर सहेजने पर पूरे कॉलम का पुनर्लेखन ही मुद्दा है: mapper कभी ट्री का अंतर नहीं निकालता। वर्ज़न 1 layouts पढ़ने पर मेमोरी में अपग्रेड होते हैं और अगली बार डैशबोर्ड सहेजे जाने पर वर्ज़न 2 के रूप में वापस लिखे जाते हैं, इसलिए पुराना डेटा आलस्य से migrate होता है। `updated_at` जाँच समवर्ती संपादनों को ज़ोर से विफल करती है बजाय इसके कि एक उपयोगकर्ता चुपचाप दूसरे का layout अधिलेखित करे। और `metricIds()` एक क्रॉस-रेफ़रेंस नियम को क्रिया में दिखाता है: मीट्रिक साझा हैं, इसलिए LOB केवल उनकी IDs संग्रहीत करता है।

## कब उपयोग करें

- एक संरचना एक अकेली एंटिटी के स्वामित्व में है और हमेशा उसके साथ लोड और सहेजी जाती है: डैशबोर्ड layouts, फ़ॉर्म परिभाषाएँ, वर्कफ़्लो ग्राफ़, उपयोगकर्ता प्राथमिकताएँ, मूल्य निर्धारण नियम ट्री।
- संरचना अनियमित या बहुरूपी है, और एक टेबल-प्रति-नोड मैपिंग को कई विरल टेबल चाहिए होंगी।
- आकार उससे तेज़ विकसित होता है जितनी तेज़ी से आप स्कीमा migrations चलाना चाहते हैं।
- आपको एक अपरिवर्तनीय स्नैपशॉट चाहिए, जैसे checkout पर सटीक कार्ट सामग्री और मूल्य विभाजन, ऑडिट के लिए रखा गया और कभी संपादित नहीं।
- डेटाबेस एक JSON टाइप देता है, इसलिए अगर कोई फ़ील्ड महत्वपूर्ण हो जाता है तो आप बाद में भी लक्षित इंडेक्स या constraints जोड़ सकते हैं।

## कब उपयोग न करें

- आपको संरचना के अंदर के फ़ील्ड पर नियमित रूप से क्वेरी, join, या aggregate करना है। उन फ़ील्ड को कॉलम ([एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/)) या टेबल ([डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/)) से मैप करें।
- दूसरी एंटिटी को संरचना के हिस्सों को रेफ़र करना है। कुछ भी एक blob में foreign key नहीं रख सकता; [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/) उपयोग करें।
- संरचना में ऐसा डेटा है जो साझा है और सुसंगत रहना चाहिए, जैसे ग्राहक नाम या प्रोडक्ट क़ीमतें। कई LOBs के अंदर की कॉपियाँ अलग-अलग बहती हैं।
- कई उपयोगकर्ता एक ही संरचना के अलग हिस्सों को समवर्ती रूप से संपादित करते हैं। पूरे कॉलम का पुनर्लेखन हर संपादन को एक संभावित टकराव बनाता है।
- आप इसे मूल बिज़नेस डेटा के लिए स्कीमा डिज़ाइन करने से बचने के लिए उठा रहे हैं। वह रास्ता आमतौर पर [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/) जैसी ही समस्याओं की ओर ले जाता है: कमज़ोर टाइपिंग, कोई integrity नहीं, और दर्दनाक रिपोर्टिंग।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक कॉलम कई टेबल की जगह लेता है; mapper कुछ पंक्तियों का है। | सादा SQL डेटाबेस-विशिष्ट JSON ऑपरेटर के बिना अंदर नहीं देख सकता। |
| एक पूरा ग्राफ़ लोड और सहेजना एक पठन और एक लेखन है। | LOB के अंदर कोई foreign keys नहीं, कोई check constraints नहीं, और थोड़ी टाइप जाँच। |
| अनियमित और बहुरूपी संरचनाएँ स्वाभाविक रूप से फ़िट होती हैं। | हर सहेजना पूरे मान को फिर से लिखता है, एक-फ़ील्ड बदलाव के लिए भी। |
| आकार बदलावों को कोड चाहिए, स्कीमा migrations नहीं। | पुराने serialized डेटा को हमेशा के लिए कोड से अपग्रेड करना होगा, या थोक में migrate करना होगा। |
| एक अपरिवर्तनीय दस्तावेज़ के रूप में स्नैपशॉट और वर्ज़न करना आसान। | LOB में कॉपी किया साझा डेटा पुराना हो जाता है; LOB के अंदर पहचान खो जाती है। |

केंद्रीय तनाव लचीलापन बनाम डेटाबेस गारंटी है। Serialized LOB संरचना को स्कीमा से बाहर और एप्लिकेशन कोड में ले जाता है, जो बदलाव को सस्ता और लोडिंग को तेज़ बनाता है, और यह डेटाबेस को कॉलम के अंदर की हर चीज़ से अंधा बना देता है। वह अंधापन उस डेटा के लिए ठीक है जिसे केवल स्वामी एप्लिकेशन पढ़ता है। यह एक गंभीर लागत बन जाता है जब रिपोर्ट, दूसरी सर्विस, या integrity नियमों को अंदर देखने की ज़रूरत होती है, इसलिए सीमा सावधानी से चुनें और क्वेरी योग्य तथ्यों को LOB के बगल में वास्तविक कॉलम में रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **JSON या किसी दूसरे प्रलेखित फ़ॉर्मेट को प्राथमिकता दें** मूल ऑब्जेक्ट serialization पर। भाषा-मूल बाइनरी फ़ॉर्मेट क्लास बदलावों पर टूटते हैं और एक सुरक्षा जोखिम हो सकते हैं; OWASP अविश्वसनीय डेटा को deserialize करने के बारे में चेतावनी देता है।
- **हर दस्तावेज़ को वर्ज़न करें।** एक `version` फ़ील्ड और हर वर्ज़न के लिए एक अपग्रेड फ़ंक्शन कम लागत लेते हैं और आपको बाद में अनुमान लगाने से बचाते हैं। आलसी अपग्रेड को कभी-कभार के थोक पुनर्लेखन के साथ जोड़ें ताकि पुराने वर्ज़न अंततः ग़ायब हो जाएँ, बहुत कुछ कॉलम के लिए [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) की तरह।
- **पढ़ने पर सत्यापित करें।** संग्रहीत JSON को अविश्वसनीय इनपुट मानें; एक स्कीमा validator या type guard भ्रष्ट या हाथ से संपादित पंक्तियों को जल्दी पकड़ता है।
- **क्वेरी दिखने पर फ़ील्ड को बढ़ावा दें।** अगर कोई फ़ील्ड `WHERE` clauses में दिखने लगता है, तो उसे एक वास्तविक कॉलम (या, सपोर्ट करने वाले डेटाबेस में, एक generated कॉलम) में कॉपी करें और उसे इंडेक्स करें।
- **आकार का ध्यान रखें।** डेटाबेस बड़े मानों को पंक्ति से बाहर संग्रहीत करते हैं (PostgreSQL इसे TOAST कहता है), जो बहुत बड़े LOBs को पढ़ने और अपडेट करने में धीमा बनाता है। दस्तावेज़ों को किलोबाइट में रखें, मेगाबाइट में नहीं।
- **डेटाबेस के JSON सपोर्ट का जानबूझकर उपयोग करें।** `jsonb` इंडेक्स और ऑपरेटर कभी-कभार की क्वेरी को बचा सकते हैं, लेकिन अगर आप उन पर भारी निर्भर हैं, तो एक दस्तावेज़ डेटाबेस बेहतर हो सकता है; [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/) देखें।

## ज्ञात उपयोग

- PostgreSQL के `json` और `jsonb` टाइप, MySQL का `JSON` टाइप, और SQLite के JSON फ़ंक्शन रिलेशनल पंक्तियों के अंदर serialized ऑब्जेक्ट ग्राफ़ रखने के लिए व्यापक रूप से उपयोग होते हैं।
- Ruby on Rails Active Record के `serialize` और `store` मेथड hashes और ऑब्जेक्ट को एक अकेले टेक्स्ट या JSON कॉलम में persist करते हैं।
- Entity Framework Core वर्ज़न 7 से `ToJson` के साथ owned types को एक JSON कॉलम से मैप कर सकता है।
- Hibernate 6 `@JdbcTypeCode(SqlTypes.JSON)` के साथ embeddable और संग्रह टाइप को JSON कॉलम से मैप करना सपोर्ट करता है।

## संबंधित पैटर्न

- [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/): एक छोटे मान को टाइप्ड कॉलम में समतल करता है; इसे तब उपयोग करें जब आपको फ़ील्ड क्वेरी करने हों।
- [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/): स्वामित्व वाले children को उनकी अपनी टेबल से मैप करता है, अधिक मैपिंग कोड की लागत पर उन्हें क्वेरी योग्य रखते हुए।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): किसी भी ऐसी चीज़ के लिए आवश्यक जिसे दूसरी एंटिटी को रेफ़र करना है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): serialized ग्राफ़ संभालना सबसे आसान है जब उनके हिस्से अपरिवर्तनीय मान हों।
- [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/): एक निश्चित स्कीमा से बचने का एक और तरीका, अलग और अक्सर बदतर लाभ-हानि के साथ।
- [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/): जब आपका अधिकांश डेटा दस्तावेज़-आकार का हो, तो एक दस्तावेज़ स्टोर एक बेहतर घर हो सकता है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): स्कीमा-migration अनुशासन जिसका LOB के अंदर वर्ज़न अपग्रेड प्रतिबिंब हैं।
- [डेटा मैपर](../डेटा-मैपर/): owner का mapper serialization करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। पैटर्न का स्रोत। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Serialized LOB”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/serializedLOB.html>
- Martin Fowler, “EmbeddedDocument”, martinfowler.com bliki। एक एप्लिकेशन से होकर गुज़रने वाले JSON दस्तावेज़ों को संभालने पर। <https://martinfowler.com/bliki/EmbeddedDocument.html>
- PostgreSQL दस्तावेज़ीकरण, “JSON Types”। <https://www.postgresql.org/docs/current/datatype-json.html>
- PostgreSQL दस्तावेज़ीकरण, “TOAST”। <https://www.postgresql.org/docs/current/storage-toast.html>
- Ruby on Rails API, “ActiveRecord::AttributeMethods::Serialization::ClassMethods”। <https://api.rubyonrails.org/classes/ActiveRecord/AttributeMethods/Serialization/ClassMethods.html>
- OWASP, “Deserialization Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 4 एन्कोडिंग फ़ॉर्मेट और स्कीमा विकास पर चर्चा करता है।
- Wikipedia, “Serialization”। <https://en.wikipedia.org/wiki/Serialization>

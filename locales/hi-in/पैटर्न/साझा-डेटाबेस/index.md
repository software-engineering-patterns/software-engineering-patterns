---
title: साझा डेटाबेस
slug: साझा-डेटाबेस
category: enterprise-integration
kind: pattern
summary: एप्लिकेशन को एक ही डेटाबेस पढ़वाकर और लिखवाकर एकीकृत करें, ताकि हर एप्लिकेशन डेटा की एक सुसंगत कॉपी देखे।
aliases:
  - शेयर्ड डेटाबेस
  - साझा डेटाबेस
  - एकीकरण डेटाबेस
  - Shared Database
  - Integration Database
tags:
  - integration-styles
  - databases
  - eip
  - microservices
related:
  - डेटाबेस-पर-सर्विस
  - फ़ाइल-ट्रांसफ़र
  - रिमोट-प्रोसीजर-इनवोकेशन
  - मैसेजिंग
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - कैनोनिकल-डेटा-मॉडल
  - शेयर्ड-कर्नेल
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
---
# साझा डेटाबेस

## सारांश

Shared Database एप्लिकेशन को एक ही डेटाबेस की ओर इंगित करके एकीकृत करता है। sync करने को कुछ नहीं क्योंकि केवल एक कॉपी है: जब ऑर्डर एप्लिकेशन एक पंक्ति लिखता है, तो गोदाम एप्लिकेशन अगले मिलीसेकंड में उसे पढ़ सकता है, और दोनों एक ट्रांज़ैक्शन के अंदर संबंधित डेटा बदल सकते हैं। क़ीमत यह है कि [डेटाबेस स्कीमा](https://en.wikipedia.org/wiki/Database_schema) एक सार्वजनिक इंटरफ़ेस बन जाता है जिस पर हर एप्लिकेशन निर्भर है, जो उसे बदलना और उसका मालिक होना कठिन बनाता है।

## अन्य नाम

एकीकरण डेटाबेस (Integration Database), वह नाम जिसे Martin Fowler कई एप्लिकेशन की सेवा के लिए डिज़ाइन किए डेटाबेस के लिए उपयोग करते हैं, एक Application Database के विपरीत जो एक की सेवा करता है।

## उद्देश्य

कई एप्लिकेशन को एक ही डेटा तक तत्काल, सुसंगत पहुँच दें, उसे एक बार, एक जगह, ट्रांज़ैक्शनल गारंटियों के एक समूह के तहत संग्रहीत करके।

## समस्या

एक मध्यम आकार का रिटेलर तीन एप्लिकेशन चलाता है: एक ऑर्डर सिस्टम, एक गोदाम सिस्टम, और एक बिलिंग सिस्टम। वे अलग टीमों द्वारा लिखे गए थे लेकिन सभी एक ही रिलेशनल डेटाबेस सर्वर पर रहते हैं। ऑर्डर सिस्टम को एक ऑर्डर स्वीकार करने से पहले स्टॉक स्तर जानना है। गोदाम सिस्टम को उन्हें चुनने के लिए नए ऑर्डर देखने हैं। बिलिंग को उन्हें इनवॉइस करने के लिए ship हुए ऑर्डर देखने हैं।

टीमों ने रात्रि फ़ाइलें export करने की कोशिश की, और ग्राहकों ने ऐसे आइटम ऑर्डर किए जो घंटों पहले बिक चुके थे। उन्होंने सिस्टम के बीच APIs बनाने पर विचार किया, लेकिन उसका मतलब तीन नई सर्विस, नेटवर्क विफलता संभालना, और स्टॉक और ऑर्डर को सुसंगत रखने का एक तरीका था जब एक कॉल आधे रास्ते विफल हो। इस बीच डेटा वहीं बैठा था, उसी सर्वर पर टेबल में।

तो ऑर्डर सिस्टम `stock_levels` को सीधे पढ़ता है और ऑर्डर insert करने वाले उसी ट्रांज़ैक्शन में उसे घटाता है। कोई ऑर्डर कभी ऐसे स्टॉक के विरुद्ध स्वीकार नहीं हो सकता जो वहाँ नहीं, क्योंकि डेटाबेस की [ACID](https://en.wikipedia.org/wiki/ACID) गारंटियाँ दोनों लेखनों को एक बनाती हैं। कुछ समय के लिए, यह अद्भुत है।

फिर गोदाम टीम click-and-collect को सपोर्ट करने के लिए `stock_levels.on_hand` को `on_hand` और `reserved` में बाँटती है। ऑर्डर सिस्टम, जिसके बारे में गोदाम टीम में किसी को नहीं पता था कि वह उस कॉलम को लिख रहा था, ज़रूरत से ज़्यादा बेचने लगता है। बिलिंग टीम एक इंडेक्स जोड़ती है जो गोदाम की रात्रि cycle count को बीस मिनट के लिए टेबल lock करवाता है। हर स्कीमा बदलाव को अब तीन टीमों के साथ एक मीटिंग चाहिए, और किसी को यक़ीन नहीं कि `orders` में ख़राब पंक्ति किस एप्लिकेशन ने लिखी।

## संदर्भ और प्रभावी कारक

- **संगति मूल्यवान है।** वह डेटा जो कभी असहमत नहीं होना चाहिए (स्टॉक और ऑर्डर, शेष और भुगतान) एक नेटवर्क के पार की तुलना में एक ट्रांज़ैक्शन के अंदर संरक्षित करना कहीं आसान है।
- **ताज़गी मुफ़्त है।** एक साझा टेबल का कोई sync अंतराल नहीं, कोई पुरानी कॉपी नहीं, और कोई मिलान जॉब नहीं।
- **स्कीमा एक API बन जाता है।** हर कॉलम जिसे कोई भी एप्लिकेशन पढ़ता है, एक contract का हिस्सा है जिसे किसी ने नहीं लिखा और कोई वर्ज़न नहीं कर सकता।
- **स्वामित्व धुंधला होता है।** जब कई एप्लिकेशन एक ही टेबल लिखते हैं, तो कोई अकेली टीम उसके invariants की मालिक नहीं, और बिज़नेस नियम हर एप्लिकेशन में डुप्लिकेट (या विरोधाभासी) हो जाते हैं।
- **रन टाइम पर coupling।** एप्लिकेशन एक सर्वर पर locks, connections, और I/O के लिए प्रतिस्पर्धा करते हैं। एक टीम की भारी क्वेरी सबका outage है।
- **deployment coupling।** एक स्कीमा migration को हर एप्लिकेशन के वर्तमान और अगले वर्ज़न के साथ संगत होना चाहिए, इसलिए releases समन्वित होते हैं।
- **अलग ज़रूरतें, एक मॉडल।** हर एप्लिकेशन डेटा का अपना आकार चाहता है; एक अकेला स्कीमा एक समझौता है जिसे उनमें से कोई नहीं चुनता।

## समाधान

वह डेटा जिसकी कई एप्लिकेशन को ज़रूरत है, एक डेटाबेस में, एक स्कीमा के साथ संग्रहीत करें, और हर एप्लिकेशन को सामान्य क्वेरी और ट्रांज़ैक्शन के साथ सीधे उस तक पहुँचने दें। डेटाबेस का ट्रांज़ैक्शन manager एकीकरण क्रियाविधि बन जाता है: यह परस्पर विरोधी लेखनों को क्रमबद्ध करता है, constraints लागू करता है, और हर commit हुए बदलाव को एक साथ हर एप्लिकेशन को दृश्यमान बनाता है।

लापरवाही से उपयोग किया जाए, तो यह एक [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) जाल है। जानबूझकर उपयोग किया जाए, तो यह कुछ अनुशासनों के साथ सबसे अच्छा काम करता है जो साझा स्कीमा को एक डिज़ाइन किए इंटरफ़ेस के क़रीब कुछ बनाते हैं:

- **स्वामित्व वाली टेबल।** हर टेबल का एक स्वामी एप्लिकेशन है जो उसे लिखता है। दूसरे एप्लिकेशन केवल पढ़ते हैं, या स्वामी द्वारा दिए एक routine के ज़रिए लिखते हैं।
- **एकीकरण स्कीमा।** दूसरे एप्लिकेशन स्वामित्व वाली टेबल को सीधे क्वेरी नहीं करते। वे एक अलग स्कीमा में [database views](https://en.wikipedia.org/wiki/Database_view) और संग्रहीत routines उपयोग करते हैं, जिन्हें स्वामी टीम एक प्रकाशित, वर्ज़न किए contract के रूप में मानती है।
- **डेटाबेस में constraints।** invariants जिनका हर एप्लिकेशन को सम्मान करना है (ग़ैर-ऋणात्मक स्टॉक, मान्य status संक्रमण, foreign keys) डेटाबेस constraints के रूप में रहते हैं, ऐसे एप्लिकेशन कोड में नहीं जिसे एक चौथा एप्लिकेशन छोड़ सकता है।

प्रतिभागी हैं:

- **साझा डेटाबेस**: एकीकृत डेटा रखने वाला एक तार्किक डेटाबेस।
- **स्वामी एप्लिकेशन**: एक टेबल की सामग्री और invariants के लिए ज़िम्मेदार एप्लिकेशन।
- **क्लाइंट एप्लिकेशन**: वे एप्लिकेशन जो डेटा पढ़ते हैं, या स्वामी के contract के ज़रिए उसे बदलते हैं।
- **Contract ऑब्जेक्ट**: views, फ़ंक्शन, और अनुमतियाँ जो परिभाषित करती हैं कि हर क्लाइंट क्या देख और कर सकता है।

## संरचना

```mermaid
flowchart LR
    subgraph DB[Shared database]
        S[(sales schema)]
        I[(inventory schema)]
        API[integration schema: views and functions]
    end
    O[Order application] -- owns --> S
    W[Warehouse application] -- owns --> I
    O -- reserve_stock() --> API
    W -- orders_to_pick view --> API
    B[Billing application] -- shipped_orders view --> API
    API --> S
    API --> I
```

हर एप्लिकेशन केवल अपना स्कीमा लिखता है। एप्लिकेशन-पार पहुँच एकीकरण स्कीमा से होकर जाती है, जिसे स्वामी टीमें एक contract के रूप में बनाए रखती हैं: वे आंतरिक कॉलम का नाम स्वतंत्र रूप से बदल सकती हैं जब तक views और फ़ंक्शन अपना प्रकाशित आकार रखें। यह सब अभी भी एक डेटाबेस में चलता है, इसलिए एक अकेला ट्रांज़ैक्शन अभी भी एक ऑर्डर insert और एक स्टॉक आरक्षण में फैल सकता है।

## उदाहरण

गोदाम टीम `inventory` स्कीमा की मालिक है। ऑर्डर सिस्टम को `inventory.stock_levels` सीधे अपडेट करने देने के बजाय, यह `integration` स्कीमा में एक फ़ंक्शन प्रकाशित करती है और ऑर्डर सिस्टम को उसे कॉल करने की अनुमति देती है, और कुछ नहीं।

```sql
-- Owned by the warehouse team. Internal columns may change; this contract may not.
CREATE FUNCTION integration.reserve_stock(p_sku text, p_quantity int)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE inventory.stock_levels
     SET reserved = reserved + p_quantity
   WHERE sku = p_sku AND on_hand - reserved >= p_quantity
  RETURNING true;
$$;

-- Owned by the sales team, read by the warehouse.
CREATE VIEW integration.orders_to_pick AS
  SELECT o.id AS order_id, l.sku, l.quantity, o.placed_at
    FROM sales.orders o JOIN sales.order_lines l ON l.order_id = o.id
   WHERE o.status = 'placed';

GRANT EXECUTE ON FUNCTION integration.reserve_stock(text, int) TO order_app;
GRANT SELECT ON integration.orders_to_pick TO warehouse_app;
```

ऑर्डर एप्लिकेशन एक ट्रांज़ैक्शन में एक ऑर्डर देता है और स्टॉक आरक्षित करता है। अगर कोई पंक्ति आरक्षित नहीं हो सकती, तो पूरा ऑर्डर rollback होता है और कोई स्टॉक नहीं रखा जाता।

```typescript
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 10 });

export interface NewOrder {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super(`insufficient stock for ${sku}`);
    this.name = "OutOfStockError";
  }
}

export async function placeOrder(order: NewOrder): Promise<string> {
  // Reserve in a stable order so two concurrent orders cannot deadlock on the same SKUs.
  const lines = [...order.lines].sort((a, b) => a.sku.localeCompare(b.sku));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const line of lines) {
      const result = await client.query<{ reserved: boolean | null }>(
        "SELECT integration.reserve_stock($1, $2) AS reserved",
        [line.sku, line.quantity],
      );
      if (result.rows[0]?.reserved !== true) throw new OutOfStockError(line.sku);
    }

    const inserted = await client.query<{ id: string }>(
      "INSERT INTO sales.orders (customer_id, status, placed_at) VALUES ($1, 'placed', now()) RETURNING id",
      [order.customerId],
    );
    const orderId = inserted.rows[0]?.id;
    if (!orderId) throw new Error("order insert returned no id");

    for (const line of lines) {
      await client.query(
        "INSERT INTO sales.order_lines (order_id, sku, quantity) VALUES ($1, $2, $3)",
        [orderId, line.sku, line.quantity],
      );
    }

    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

गोदाम एप्लिकेशन अपनी कार्य कतार view के ज़रिए पढ़ता है और कभी `sales.orders` को सीधे नहीं छूता:

```typescript
interface PickTask {
  order_id: string;
  sku: string;
  quantity: number;
  placed_at: Date;
}

export async function nextPickTasks(warehousePool: pg.Pool, limit = 100): Promise<PickTask[]> {
  const { rows } = await warehousePool.query<PickTask>(
    "SELECT order_id, sku, quantity, placed_at FROM integration.orders_to_pick ORDER BY placed_at LIMIT $1",
    [limit],
  );
  return rows;
}

try {
  const orderId = await placeOrder({ customerId: "c-1042", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
  console.info(`order ${orderId} placed`);
} catch (error) {
  if (error instanceof OutOfStockError) console.warn(`rejected: ${error.sku} is out of stock`);
  else throw error;
}
```

पैटर्न का मूल्य `placeOrder` में दिखता है: एक ऑर्डर और उसके स्टॉक आरक्षण एक साथ commit होते हैं या बिल्कुल नहीं, बिना क्षतिपूर्ति लॉजिक, बिना पुनःप्रयास, और बिना किसी खिड़की के जहाँ वे असहमत हों। अनुशासन SQL में दिखता है: गोदाम टीम अब ऑर्डर सिस्टम को तोड़े बिना `stock_levels` को बाँट, नाम बदल, या फिर से इंडेक्स कर सकती है, जब तक `reserve_stock` अपना signature और अर्थ रखे।

## कब उपयोग करें

- कुछ एप्लिकेशन, एक ही संगठन के स्वामित्व में और आदर्श रूप से वही कुछ टीमें, को एक ही डेटा तक मज़बूती से सुसंगत पहुँच चाहिए।
- एप्लिकेशन-पार invariants स्वतंत्र deploy योग्यता से अधिक मायने रखते हैं: स्टॉक और ऑर्डर, बहीखाते और भुगतान, सीट इन्वेंटरी और बुकिंग।
- आप पैकेज्ड या legacy एप्लिकेशन एकीकृत कर रहे हैं जो पहले से एक डेटाबेस साझा करते हैं और बदले नहीं जा सकते।
- रिपोर्टिंग टूल जैसे केवल-पठन उपभोक्ताओं को वर्तमान परिचालन डेटा चाहिए और वे समर्पित views या एक read replica उपयोग कर सकते हैं।
- आप एक monolith को बाँटने के बीच में हैं और स्वामित्व के सर्विस दर सर्विस खिसकने तक एक अस्थायी पुल चाहिए।

## कब उपयोग न करें

- टीमों को अपने एप्लिकेशन स्वतंत्र रूप से deploy और विकसित करने हैं। [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) उपयोग करें और APIs या [मैसेजिंग](../मैसेजिंग/) के ज़रिए एकीकृत करें।
- एप्लिकेशन अलग संगठनों या विश्वास सीमाओं के हैं। एक डेटाबेस साझा करना किसी भी इंटरफ़ेस से कहीं अधिक पहुँच देता है।
- एक एप्लिकेशन का कार्यभार दूसरों को भूखा रखेगा (एक परिचालन डेटाबेस पर भारी एनालिटिक्स)। इसके बजाय एक अलग संग्रहण को भरें।
- एप्लिकेशन के पास एक ही अवधारणा के वास्तव में अलग मॉडल हैं, और उन पर एक स्कीमा थोपना एक सबसे-निचले-आम-हर डिज़ाइन पैदा करता है।
- पैमाना माँगता है कि अलग डेटा अलग तकनीकों पर या अलग क्षेत्रों में रहे।
- कोई हर साझा टेबल के लिए एक स्वामी नहीं बता सकता। स्वामित्व के बिना पैटर्न डेटाबेस पैमाने पर [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/) समस्या में गिर जाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटा की एक कॉपी; कोई sync अंतराल नहीं | स्कीमा एक छिपी, बिना वर्ज़न की API बन जाता है |
| जो अन्यथा अलग सिस्टम होते उनमें ACID ट्रांज़ैक्शन | स्कीमा बदलावों को हर क्लाइंट में समन्वय चाहिए |
| परिचित तकनीक; कोई नया middleware नहीं | एप्लिकेशन locks, connections, और I/O के लिए प्रतिस्पर्धा करते हैं |
| डेटाबेस constraints सबके लिए साझा invariants लागू करते हैं | बिज़नेस लॉजिक हर एप्लिकेशन में डुप्लिकेट होने की प्रवृत्ति रखता है |
| डोमेन के पार आसान तदर्थ क्वेरी और रिपोर्टिंग | यह बताना कठिन कि किस एप्लिकेशन ने क्या लिखा, और क्यों |
| कुछ सह-स्थित एप्लिकेशन के लिए बनाने में तेज़ | विफलता का एक अकेला बिंदु और scaling की एक अकेली सीमा |

केंद्रीय तनाव संगति बनाम स्वायत्तता है। एक साझा डेटाबेस आपको मुफ़्त में उपलब्ध सबसे मज़बूत संगति देता है, और हर टीम की अपना डेटा बदलने की स्वतंत्रता छीन लेता है। Integration Database और Application Database के बीच Fowler का भेद इसे पकड़ता है: पहला सहमति के लिए अनुकूलित करता है, दूसरा बदलाव के लिए। अधिकांश संगठन जो एक साझा डेटाबेस से शुरू करते हैं, अंततः संदेशों से एकीकृत प्रति-एप्लिकेशन डेटाबेस की ओर बढ़ते हैं, स्वतंत्र releases वापस पाने के लिए [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) स्वीकार करते हुए। ऊपर के अनुशासन (स्वामित्व वाली टेबल, एक एकीकरण स्कीमा, डेटाबेस में constraints) उस क्षय को धीमा करते हैं और अंतिम विभाजन को सस्ता बनाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्वामित्व लिखें।** एक टेबल-से-स्वामी map रखें, और उसे डेटाबेस भूमिकाओं से लागू करें: हर एप्लिकेशन अपने credentials से जुड़ता है और उसके पास केवल वे grants हैं जिनकी उसे ज़रूरत है।
- **expand और contract migrations उपयोग करें।** पहले नया कॉलम या view जोड़ें, हर क्लाइंट को migrate करें, फिर पुराना हटाएँ। कभी जगह पर नाम न बदलें।
- **ट्रांज़ैक्शन दायरे पर नज़र रखें।** एप्लिकेशन-पार ट्रांज़ैक्शन पैटर्न की महाशक्ति और उसका सबसे बड़ा प्रतिस्पर्धा जोखिम हैं। उन्हें छोटा रखें, और deadlocks से बचने के लिए पंक्तियाँ एक सुसंगत क्रम में प्राप्त करें।
- **कच्ची टेबल के बजाय views और routines को प्राथमिकता दें।** वे स्वामी को एक स्थिर आकार के पीछे आंतरिक भाग refactor करने देते हैं, और वे contract को स्वयं डेटाबेस में प्रलेखित करते हैं।
- **रिपोर्टिंग भार अलग करें।** भारी पाठकों को एक read replica या [change data capture](https://en.wikipedia.org/wiki/Change_data_capture) से भरे एक warehouse की ओर इंगित करें।
- **निकास की योजना बनाएँ।** अगर सर्विस अंततः बँटेंगी, तो बदलावों को इवेंट के रूप में प्रकाशित करें (उदाहरण के लिए एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के साथ) ताकि उपभोक्ता साझा टेबल जाने से पहले अपनी कॉपियाँ बनाना शुरू कर सकें।
- **एकीकरण गोंद के रूप में triggers से बचें।** एक [database trigger](https://en.wikipedia.org/wiki/Database_trigger) जिसे एक टीम दूसरी को सूचित करने के लिए जोड़ती है, एक साझा संसाधन के अंदर व्यवहार छिपाता है जहाँ किसी को उसकी अपेक्षा नहीं।

## ज्ञात उपयोग

- enterprise resource planning suites, जहाँ वित्त, ख़रीद, इन्वेंटरी, और बिक्री मॉड्यूल एक साझा डेटाबेस पर काम करते हैं ताकि एक माल प्राप्ति स्टॉक और देय खाते एक साथ अपडेट करे।
- कई संगठनों के शुरुआती microservice migrations, जहाँ नई सर्विस एक संक्रमण अवधि के दौरान monolith का डेटाबेस पढ़ती रहती हैं; Sam Newman की *Monolith to Microservices* इसे स्पष्ट चेतावनियों के साथ एक पैटर्न के रूप में चर्चा करती है।
- business intelligence और रिपोर्टिंग टूल जो परिचालन डेटाबेस को सीधे क्वेरी करते हैं, अक्सर रिपोर्टिंग views के ज़रिए।

## संबंधित पैटर्न

- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): विपरीत चुनाव, जहाँ हर सर्विस अपने डेटा की निजी रूप से मालिक है; Chris Richardson दोनों को सूचीबद्ध करते हैं।
- [फ़ाइल ट्रांसफ़र](../फ़ाइल-ट्रांसफ़र/): export की गई कॉपियों के ज़रिए एकीकरण, decoupling के लिए ताज़गी का सौदा।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): टेबल उजागर करने के बजाय डेटा को एक स्वामी की API के पीछे छिपाता है।
- [मैसेजिंग](../मैसेजिंग/): बदलावों को asynchronous रूप से फैलाता है ताकि हर एप्लिकेशन अपना संग्रहण रख सके।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): एक डेटाबेस से बदलाव विश्वसनीय रूप से प्रकाशित करता है, टेबल साझा करने से दूर एक आम क़दम।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): उपभोक्ताओं को स्वामी की टेबल पढ़ने के बजाय स्थानीय कॉपियाँ रखने देता है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): एक साझा स्कीमा का संदेश-दुनिया समकक्ष, समान लाभों और शासन लागतों के साथ।
- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): टीमों के बीच एक मॉडल का एक छोटा हिस्सा जानबूझकर साझा करने का domain-driven design पैटर्न।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Shared Database”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SharedDataBaseIntegration.html>
- Chris Richardson, “Pattern: Shared database”, microservices.io। <https://microservices.io/patterns/data/shared-database.html>
- Chris Richardson, “Pattern: Database per service”, microservices.io। <https://microservices.io/patterns/data/database-per-service.html>
- Martin Fowler, “IntegrationDatabase”, martinfowler.com। <https://martinfowler.com/bliki/IntegrationDatabase.html>
- Martin Fowler, “ApplicationDatabase”, martinfowler.com। <https://martinfowler.com/bliki/ApplicationDatabase.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019। <https://samnewman.io/books/monolith-to-microservices/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- PostgreSQL दस्तावेज़ीकरण, “CREATE VIEW”। <https://www.postgresql.org/docs/current/sql-createview.html>

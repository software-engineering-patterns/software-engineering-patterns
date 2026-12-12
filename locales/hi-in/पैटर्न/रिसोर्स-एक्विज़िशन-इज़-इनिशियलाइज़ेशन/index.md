---
title: रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन
slug: रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
category: object-oriented-design
kind: pattern
summary: हर रिसोर्स को एक ऐसे ऑब्जेक्ट के जीवनकाल से बाँधें जो बनने पर उसे प्राप्त करता है और स्कोप से बाहर जाने पर अपने आप छोड़ देता है, ताकि हर निकास रास्ते पर सफ़ाई हो।
aliases:
  - RAII
  - स्कोप-बद्ध रिसोर्स प्रबंधन
  - Scope-Bound Resource Management
  - SBRM
tags:
  - resource-management
  - exception-safety
  - idiom
  - cpp
related:
  - स्कोप्ड-लॉकिंग
  - कनेक्शन-पूल
  - ऑब्जेक्ट-पूल
  - लीज़
  - स्ट्रक्चर्ड-कॉनकरेंसी
  - यूनिट-ऑफ़-वर्क
---
# रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन

## सारांश

रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन (RAII) एक रिसोर्स, जैसे एक फ़ाइल हैंडल, एक लॉक, एक पूल किया गया डेटाबेस कनेक्शन, या एक खुला ट्रांज़ैक्शन, को एक ऑब्जेक्ट से बाँधता है। ऑब्जेक्ट बनाना रिसोर्स प्राप्त करता है; ऑब्जेक्ट के स्कोप का अंत उसे अपने आप छोड़ता है, चाहे स्कोप सामान्य रूप से समाप्त हो, एक जल्दी `return` से, या इसलिए कि एक एक्सेप्शन खुल रहा है। यह मुहावरा C++ से आता है, जहाँ डिस्ट्रक्टर इसे डिफ़ॉल्ट शैली बनाते हैं। TypeScript और आधुनिक JavaScript अब `using` और `await using` घोषणाओं के साथ इसे सीधे सपोर्ट करते हैं।

## अन्य नाम

RAII; स्कोप-बद्ध रिसोर्स प्रबंधन (Scope-Bound Resource Management, SBRM), एक नाम जिसे कई लोग अधिक वर्णनात्मक पाते हैं। नज़दीकी रूप से संबंधित भाषा फ़ीचर दूसरे नामों से जाने जाते हैं: C# में `using`, Java में try-with-resources, Python में `with`, Go और Swift में `defer`, और Rust में `Drop` ट्रेट।

## उद्देश्य

किसी रिसोर्स को छोड़ना भूलना असंभव बनाना, छोड़ने को किसी ऐसी चीज़ से जोड़कर जिसके होने की भाषा गारंटी देती है: एक स्कोप का अंत। हर प्रकार के रिसोर्स की सफ़ाई एक बार, एक क्लास में लिखी जाती है, हर उपयोग साइट पर एक बार नहीं।

## समस्या

एक इन्वेंटरी सर्विस वेयरहाउस के बीच स्टॉक ले जाती है। हर ट्रांसफ़र एक डेटाबेस पूल से एक कनेक्शन उधार लेता है, एक ट्रांज़ैक्शन खोलता है, दो स्टॉक पंक्तियों को लॉक करता है, मात्राएँ जाँचता है, और दोनों पंक्तियों को अपडेट करता है। पारंपरिक शैली में लिखा, यह ऐसा दिखता है:

```typescript
async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    try {
      const onHand = await readOnHand(client, sku, from);
      if (onHand < qty) return { ok: false as const, reason: "insufficient" };
      await move(client, sku, from, to, qty);
      await client.query("COMMIT");
      return { ok: true as const };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  } finally {
    client.release();
  }
}
```

अपर्याप्त स्टॉक के लिए जल्दी `return` देखें। यह `COMMIT` और `ROLLBACK` दोनों को छोड़ देता है, इसलिए कनेक्शन पंक्ति लॉक रखे एक खुले ट्रांज़ैक्शन के साथ पूल में लौट जाता है। उस कनेक्शन को उधार लेने वाली अगली रिक्वेस्ट किसी और का ट्रांज़ैक्शन विरासत में पाती है। प्रोडक्शन में यह रहस्यमय लॉक प्रतीक्षाओं के रूप में दिखता है और, अंततः, ट्रैफ़िक उछाल के दौरान पूल समाप्ति के रूप में, जो पूरी सर्विस को गिरा देता है।

बग विदेशी नहीं है। पूल को छूने वाला हर फ़ंक्शन वही नेस्टेड `try`/`finally` नृत्य दोहराता है, और हर दोहराव एक निकास रास्ते को गलत करने का एक और मौक़ा है। गार्बेज कलेक्शन मदद नहीं करता, क्योंकि यह मेमोरी को किसी अनिर्दिष्ट बाद के समय पर वापस लेता है और डेटाबेस कनेक्शन या लॉक के बारे में कुछ नहीं जानता।

## संदर्भ और प्रभावी कारक

- **रिसोर्स दुर्लभ और बाहरी हैं।** कनेक्शन, फ़ाइल डिस्क्रिप्टर, लॉक और सॉकेट सीमित हैं, और उन्हें बहुत देर तक रखना दूसरी रिक्वेस्ट को नुक़सान पहुँचाता है।
- **फ़ंक्शन के कई निकास रास्ते हैं।** जल्दी return, फेंके गए एरर और अस्वीकृत promise सभी को वही सफ़ाई चाहिए।
- **सफ़ाई का क्रम मायने रखता है।** किसी ट्रांज़ैक्शन को उसके कनेक्शन के पूल में लौटने से पहले रोलबैक होना चाहिए; लॉक प्राप्ति के उल्टे क्रम में छोड़े जाते हैं।
- **गार्बेज कलेक्शन नियतात्मक नहीं है।** फ़ाइनलाइज़र देर से चल सकते हैं या कभी नहीं, इसलिए उन पर मेमोरी के अलावा किसी चीज़ का भरोसा नहीं किया जा सकता।
- **दोहराया गया सफ़ाई कोड सड़ जाता है।** जितनी अधिक जगहें `finally { release() }` लिखती हैं, उतनी अधिक जगहें अंततः इसे गलत करेंगी।
- **सफ़ाई भी विफल हो सकती है।** एक रोलबैक तब एरर फेंक सकता है जब एक पहले का एरर पहले से फैल रहा हो, और आप दोनों को रखना चाहते हैं।

## समाधान

हर प्रकार के रिसोर्स को एक छोटी क्लास में लपेटें। कंस्ट्रक्टर (या एक स्टैटिक async फ़ैक्टरी, क्योंकि कंस्ट्रक्टर async नहीं हो सकते) रिसोर्स प्राप्त करता है और न कर पाने पर विफल होता है। एक डिस्पोज़ल मेथड उसे छोड़ता है, और एक से अधिक बार कॉल करना सुरक्षित है। फिर इंस्टेंस को एक स्कोप-बद्ध संरचना के साथ घोषित करें ताकि भाषा स्कोप से हर निकास पर, घोषणा के उल्टे क्रम में, डिस्पोज़ल मेथड कॉल करे।

C++ में, वह संरचना एक लोकल वेरिएबल का डिस्ट्रक्टर है। TypeScript 5.2 और बाद में, यह `using` घोषणा है, जो `[Symbol.dispose]()` कॉल करती है, या `await using`, जो `[Symbol.asyncDispose]()` की प्रतीक्षा करती है। ये ECMAScript Explicit Resource Management प्रस्ताव से आते हैं।

प्रतिभागी:

- **रिसोर्स**: दुर्लभ बाहरी चीज़ (कनेक्शन, ट्रांज़ैक्शन, लॉक, फ़ाइल)।
- **रिसोर्स हैंडल**: वह ऑब्जेक्ट जो रिसोर्स का मालिक है। यह बनने पर प्राप्त करता है, डिस्पोज़ल पर छोड़ता है, और अक्सर रिसोर्स का उपयोग करने का एकमात्र तरीका है।
- **स्कोप**: वह ब्लॉक जिसका अंत डिस्पोज़ल ट्रिगर करता है। यह ठीक-ठीक परिभाषित करता है कि रिसोर्स कितनी देर रखा जाता है।
- **क्लाइंट**: स्कोप में हैंडल घोषित करता है और उनका उपयोग करता है, अपने किसी सफ़ाई कोड के बिना।

यह पैटर्न “एक बार लिखो” विचार को सही स्तर पर लागू करता है: हर रिसोर्स क्लास जानती है कि अपना रिसोर्स कैसे छोड़ना है, और भाषा जानती है कि कब।

## संरचना

```mermaid
sequenceDiagram
    participant F as transferStock
    participant C as LeasedConnection
    participant T as Transaction
    F->>C: acquire(pool)
    F->>T: begin(connection)
    F->>T: query, query
    alt success
        F->>T: commit()
    else error or early return
        Note over F: no explicit cleanup code
    end
    Note over F: scope ends
    F->>T: [Symbol.asyncDispose]() rolls back if not committed
    F->>C: [Symbol.dispose]() releases to pool
```

फ़ंक्शन एक कनेक्शन प्राप्त करता है, फिर उस पर एक ट्रांज़ैक्शन। बॉडी में जो भी हो, ब्लॉक छोड़ना पहले ट्रांज़ैक्शन को डिस्पोज़ करता है (कमिट न होने पर रोलबैक करते हुए) और दूसरे कनेक्शन को (उसे पूल में लौटाते हुए)। क्रम घोषणा का उल्टा है, जो उनके बीच की निर्भरता से मेल खाता है।

## उदाहरण

हैंडल PostgreSQL के लोकप्रिय `pg` ड्राइवर जैसे आकार के एक न्यूनतम पूल इंटरफ़ेस को लपेटते हैं।

```typescript
interface QueryResult { rows: Record<string, unknown>[] }
interface PoolClient {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  release(): void;
}
interface Pool { connect(): Promise<PoolClient> }

class LeasedConnection implements Disposable {
  #released = false;
  private constructor(readonly client: PoolClient) {}

  static async acquire(pool: Pool): Promise<LeasedConnection> {
    return new LeasedConnection(await pool.connect());
  }

  [Symbol.dispose](): void {
    if (this.#released) return;
    this.#released = true;
    this.client.release();
  }
}

class Transaction implements AsyncDisposable {
  #finished = false;
  private constructor(private readonly client: PoolClient) {}

  static async begin(client: PoolClient): Promise<Transaction> {
    await client.query("BEGIN");
    return new Transaction(client);
  }

  query(sql: string, params: unknown[] = []): Promise<QueryResult> {
    if (this.#finished) throw new Error("transaction already finished");
    return this.client.query(sql, params);
  }

  async commit(): Promise<void> {
    await this.client.query("COMMIT");
    this.#finished = true;
  }

  async [Symbol.asyncDispose](): Promise<void> {
    if (this.#finished) return;
    this.#finished = true;
    await this.client.query("ROLLBACK");
  }
}
```

बिज़नेस फ़ंक्शन में अब केवल बिज़नेस लॉजिक है। हर निकास रास्ता, जल्दी return सहित, रोलबैक करता है और छोड़ता है:

```typescript
type TransferResult = { ok: true } | { ok: false; reason: "insufficient-stock"; onHand: number };

async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number): Promise<TransferResult> {
  using conn = await LeasedConnection.acquire(pool);
  await using tx = await Transaction.begin(conn.client);

  const { rows } = await tx.query(
    "SELECT on_hand FROM stock WHERE sku = $1 AND warehouse = $2 FOR UPDATE",
    [sku, from],
  );
  const onHand = Number(rows[0]?.on_hand ?? 0);
  if (onHand < qty) return { ok: false, reason: "insufficient-stock", onHand };

  await tx.query("UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND warehouse = $3", [qty, sku, from]);
  await tx.query(
    "INSERT INTO stock (sku, warehouse, on_hand) VALUES ($1, $2, $3) " +
      "ON CONFLICT (sku, warehouse) DO UPDATE SET on_hand = stock.on_hand + EXCLUDED.on_hand",
    [sku, to, qty],
  );
  await tx.commit();
  return { ok: true };
}

const result = await transferStock(pool, "PUMP-220V", "DAL-1", "PHX-2", 12);
if (!result.ok) console.warn(`Only ${result.onHand} on hand in DAL-1`);
```

एक बार की ऐसी सफ़ाई के लिए जो एक क्लास के लायक नहीं, `DisposableStack` एक स्कोप गार्ड का काम करता है, और `[Symbol.dispose]` मेथड वाला कोई भी ऑब्जेक्ट `using` के साथ काम करता है:

```typescript
function timed(metric: string, record: (name: string, ms: number) => void): Disposable {
  const started = performance.now();
  return { [Symbol.dispose]: () => record(metric, performance.now() - started) };
}

async function nightlyReorderReport(pool: Pool, record: (name: string, ms: number) => void) {
  using _timer = timed("reports.reorder.duration_ms", record);
  using cleanup = new DisposableStack();
  const conn = cleanup.use(await LeasedConnection.acquire(pool));
  cleanup.defer(() => console.info("reorder report finished"));

  const { rows } = await conn.client.query("SELECT sku FROM stock WHERE on_hand < reorder_point");
  return rows.map((r) => String(r.sku));
}
```

इसे कंपाइल करने के लिए, एक ऐसे रनटाइम को लक्षित करें जो स्पष्ट रिसोर्स प्रबंधन सपोर्ट करता हो या अपनी `lib` सेटिंग में `esnext.disposable` शामिल करें और `Symbol.dispose`, `Symbol.asyncDispose` और `DisposableStack` के लिए एक पॉलीफ़िल दें, जैसा TypeScript 5.2 रिलीज़ नोट्स बताते हैं।

## कब उपयोग करें

- कोई भी रिसोर्स जिसे नियतात्मक रूप से छोड़ा जाना चाहिए: पूल किए गए कनेक्शन, ट्रांज़ैक्शन, फ़ाइल हैंडल, सॉकेट, लॉक, अस्थायी डायरेक्टरी, सब्सक्रिप्शन, चाइल्ड प्रोसेस।
- कई निकास रास्तों वाले फ़ंक्शन, ख़ासकर जल्दी return और फेंके गए एरर।
- क्रम में प्राप्त कई रिसोर्स जिन्हें उल्टे क्रम में छोड़ा जाना चाहिए।
- लाइब्रेरी API जहाँ आप चाहते हैं कि कॉलर सफ़ाई भूल न सकें; एक डिस्पोज़ेबल हैंडल लौटाएँ।
- ऐसे टेस्ट जो फ़िक्सचर (अस्थायी फ़ाइलें, सर्वर, डेटाबेस स्कीमा) बनाते हैं जिन्हें असर्शन विफल होने पर भी हटाया जाना चाहिए।

## कब उपयोग न करें

- रिसोर्स एक गार्बेज-कलेक्टेड भाषा में सादी मेमोरी है। कलेक्टर को अपना काम करने दें।
- रिसोर्स का जीवनकाल किसी भी लेक्सिकल स्कोप से मेल नहीं खाता, जैसे एक लंबे समय तक चलने वाले सर्विस ऑब्जेक्ट द्वारा रखा गया कनेक्शन या कई रिक्वेस्ट में फैला एक सत्र। इसके बजाय स्पष्ट स्वामित्व, एक [कनेक्शन पूल](../कनेक्शन-पूल/), या समाप्ति वाली एक [लीज़](../लीज़/) का उपयोग करें।
- सफ़ाई को प्रोसेस या मशीनों के पार होना है। एक प्रोसेस में स्कोप निकास एक वितरित लॉक नहीं छोड़ सकता अगर वह प्रोसेस क्रैश हो जाए; उसके लिए लीज़ और टाइमआउट चाहिए।
- आपका रनटाइम और टूलचेन अभी `using` सपोर्ट नहीं करते और आप पॉलीफ़िल नहीं कर सकते। एक execute-around हेल्पर, जैसे `withConnection(pool, async (conn) => ...)`, एक कॉलबैक के ज़रिए वही गारंटी देता है।
- हैंडल स्कोप से बच निकलेगा, उदाहरण के लिए लौटाए जाने या संग्रहीत किए जाने से। एक डिस्पोज़ किया गया हैंडल जो अब भी रेफ़र किया जाता है, एक छोड़ने-के-बाद-उपयोग बग है जो होने की प्रतीक्षा में है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सफ़ाई हर निकास रास्ते पर चलती है, एरर और जल्दी return सहित | भाषा सपोर्ट (डिस्ट्रक्टर, `using`, `with`) या अनुशासित रैपर चाहिए |
| छोड़ने का लॉजिक हर रिसोर्स टाइप के लिए एक बार लिखा जाता है | जीवनकाल एक स्कोप से बँधा है, जो हर रिसोर्स पर नहीं बैठता |
| उल्टे क्रम में डिस्पोज़ल स्वाभाविक रूप से निर्भरताओं से मेल खाता है | स्कोप के अंत में छिपा काम पाठकों को चौंका सकता है, ख़ासकर async डिस्पोज़ल |
| कोड में रिसोर्स स्वामित्व को स्पष्ट बनाता है | डिस्पोज़ल के दौरान एरर को सावधान संचालन चाहिए (TypeScript उन्हें `SuppressedError` में लपेटता है) |
| पूल, लॉक और ट्रांज़ैक्शन के साथ जुड़ता है | अपने स्कोप से बच निकला हैंडल अब भी रेफ़र किए जाते हुए डिस्पोज़ हो जाता है |

केंद्रीय तनाव स्वचालित और स्पष्ट नियंत्रण के बीच है। RAII सफ़ाई को नज़र से बाहर ले जाता है ताकि आप उसे भूल न सकें, जो ठीक वही है जो कोड को छोटा और सुरक्षित बनाता है, और वही है जो एक ब्लॉक के अंत से असली, संभवतः धीमा या विफल होने वाला, काम करवाता है। डिस्पोज़ल मेथड को तेज़, आइडेम्पोटेंट और शांत रखें, और स्कोप-आकार वाले जीवनकाल वाले किसी भी रिसोर्स के लिए सौदा भारी रूप से आपके पक्ष में है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डिस्पोज़ल को आइडेम्पोटेंट बनाएँ।** एक फ़्लैग ट्रैक करें ताकि दोहरा डिस्पोज़ल (स्पष्ट छोड़ने के बाद स्कोप निकास) हानिरहित हो।
- **फ़ैक्टरी में प्राप्त करें, उसके बाद नहीं।** एक आधा-बना हैंडल जिसने अभी अपना रिसोर्स प्राप्त नहीं किया, या प्राप्त किया लेकिन निर्माण में बाद में विफल हुआ, पारंपरिक RAII बग है। एक स्टैटिक async फ़ैक्टरी का उपयोग करें और प्राप्ति सफल होने के बाद ही हैंडल बनाएँ।
- **डिस्पोज़ल से लापरवाही से एरर न फेंकें।** जब बॉडी पहले ही एरर फेंक चुकी हो, तो JavaScript में डिस्पोज़ल से दूसरा एरर `SuppressedError` में लपेटा जाता है; C++ में, अनवाइंडिंग के दौरान एक डिस्ट्रक्टर से एरर फेंकना प्रोग्राम को समाप्त कर देता है।
- **async सफ़ाई के लिए `await using` का उपयोग करें।** केवल `Symbol.asyncDispose` वाले ऑब्जेक्ट पर एक सादा `using` एक टाइप एरर है, जो एक उपयोगी सुरक्षा रेलिंग है।
- **लॉक गार्ड मानक मामला हैं।** C++ का `std::lock_guard` और [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) पैटर्न परस्पर अपवर्जन के लिए विशेषीकृत RAII हैं।
- **स्पष्ट रूप से कमिट करें, निहित रूप से रोलबैक करें।** ट्रांज़ैक्शन के लिए, स्कोप निकास पर सुरक्षित डिफ़ॉल्ट रोलबैक है; सफलता एक सोचा-समझा कार्य होना चाहिए।
- **टेस्टिंग।** बकाया कनेक्शन गिनने वाले एक नकली पूल का उपयोग करें और असर्ट करें कि हर टेस्ट के बाद यह शून्य है, एरर रास्तों को चलाने वाले टेस्ट सहित।

## ज्ञात उपयोग

- C++ स्टैंडर्ड लाइब्रेरी: `std::unique_ptr`, `std::shared_ptr`, `std::lock_guard`, `std::scoped_lock`, `std::fstream` और कंटेनर सभी अपने रिसोर्स डिस्ट्रक्टर में छोड़ते हैं।
- Rust `Drop` ट्रेट के ज़रिए हर स्वामित्व वाली वैल्यू पर यह विचार लागू करता है; `MutexGuard` ड्रॉप होने पर अपना लॉक छोड़ता है।
- C# `using` स्टेटमेंट और घोषणाएँ `IDisposable.Dispose` कॉल करती हैं; Java का try-with-resources `AutoCloseable.close` कॉल करता है; Python का `with` स्टेटमेंट कॉन्टेक्स्ट मैनेजर मेथड कॉल करता है।
- TypeScript 5.2 ने `using` और `await using` जोड़े, और Node.js और आधुनिक ब्राउज़र `Symbol.dispose` और `DisposableStack` के लिए मूल सपोर्ट जोड़ते रहे हैं।

## संबंधित पैटर्न

- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): लॉक पर लागू RAII, ताकि एक क्रिटिकल सेक्शन ठीक वहीं समाप्त हो जहाँ उसका स्कोप समाप्त होता है।
- [कनेक्शन पूल](../कनेक्शन-पूल/) और [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): RAII हैंडल एक पूल से उधार लेने और वापसी की गारंटी देने का सुरक्षित तरीका हैं।
- [लीज़](../लीज़/): वितरित रिसोर्स के लिए समय-सीमित स्वामित्व जहाँ स्कोप निकास पर भरोसा नहीं किया जा सकता।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): वही स्कोप-बद्ध विचार समवर्ती कार्यों पर लागू, जो अपने ब्लॉक से अधिक जीवित नहीं रह सकते।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): अक्सर एक डिस्पोज़ेबल हैंडल में लपेटा जाता है ताकि एक बिना कमिट की यूनिट स्कोप निकास पर छोड़ दी जाए।

## संदर्भ और आगे पढ़ने के लिए

- Bjarne Stroustrup, *The Design and Evolution of C++*, Addison-Wesley, 1994। मुहावरे और नाम की उत्पत्ति पर चर्चा करती है।
- Bjarne Stroustrup, *The C++ Programming Language*, चौथा संस्करण, Addison-Wesley, 2013।
- Bjarne Stroustrup, “Why doesn't C++ provide a 'finally' construct?”, C++ Style and Technique FAQ। <https://www.stroustrup.com/bs_faq2.html#finally>
- cppreference.com, “RAII”। <https://en.cppreference.com/w/cpp/language/raii>
- TC39, “ECMAScript Explicit Resource Management” प्रस्ताव। <https://github.com/tc39/proposal-explicit-resource-management>
- TypeScript दस्तावेज़, “TypeScript 5.2” रिलीज़ नोट्स, “using Declarations and Explicit Resource Management”। <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs, “using”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- Microsoft Learn, “using statement: ensure the correct use of disposable objects”। <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using>
- Steve Klabnik और Carol Nichols, *The Rust Programming Language*, “Running Code on Cleanup with the Drop Trait”। <https://doc.rust-lang.org/book/ch15-03-drop.html>
- Douglas Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Scoped Locking शामिल है।
- Wikipedia, “Resource acquisition is initialization”। <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>

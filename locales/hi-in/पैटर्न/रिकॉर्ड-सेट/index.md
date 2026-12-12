---
title: रिकॉर्ड सेट
slug: रिकॉर्ड-सेट
category: enterprise-application
kind: pattern
summary: सारणीबद्ध डेटा का एक इन-मेमोरी प्रतिनिधित्व जो एक SQL क्वेरी के परिणाम जैसा दिखता है लेकिन इधर-उधर पास, संपादित, और डेटाबेस में वापस लिखा जा सकता है।
aliases:
  - रिकॉर्ड सेट
  - डेटा सेट
  - पंक्ति सेट
  - Record Set
  - Data Set
  - Row Set
  - Disconnected Result Set
tags:
  - persistence
  - data-access
  - tabular-data
  - databases
related:
  - टेबल-मॉड्यूल
  - टेबल-डेटा-गेटवे
  - यूनिट-ऑफ़-वर्क
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - रो-डेटा-गेटवे
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - डोमेन-मॉडल
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
---
# रिकॉर्ड सेट

## सारांश

एक Record Set एक क्वेरी परिणाम की पंक्तियों और कॉलम को मेमोरी में रखता है, उस डेटाबेस connection से अलग जिसने उन्हें बनाया। बाकी एप्लिकेशन इसे पढ़ सकता है, फ़िल्टर कर सकता है, एक grid से बाँध सकता है, इसमें मान बदल सकता है, और सहेजे जाने के लिए वापस सौंप सकता है, सब कुछ एक ऐसे इंटरफ़ेस के साथ जो टेबल के आकार को दर्शाता है। यह वह डेटा संरचना है जो [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) को व्यावहारिक बनाती है और जिसके चारों ओर ADO.NET जैसे प्लेटफ़ॉर्म ने अपने टूल बनाए।

## अन्य नाम

डेटा सेट (ADO.NET का `DataSet` और `DataTable`), पंक्ति सेट (Java का `javax.sql.RowSet` परिवार), [recordset](https://en.wikipedia.org/wiki/Recordset) (क्लासिक ADO और Microsoft Access), डिस्कनेक्टेड परिणाम सेट।

## उद्देश्य

एप्लिकेशन को एक सारणीबद्ध संरचना दें जो ठीक वैसी दिखती है जैसा एक SQL क्वेरी लौटाती है, फिर भी connection से स्वतंत्र रहती है, SQL के बारे में कुछ न जानने वाले कोड द्वारा संभाली जा सकती है, और याद रखती है कि क्या बदला ताकि बदलाव वापस लिखे जा सकें।

## समस्या

आप एक थोक ऑर्डरिंग बैक ऑफ़िस चलाते हैं। बिक्री स्टाफ़ एक ग्राहक के खुले ऑर्डर एक grid में खोलते हैं, कई पंक्तियों पर मात्राएँ और छूटें समायोजित करते हैं, एक डिलीट करते हैं, एक और जोड़ते हैं, और Save दबाते हैं। बीच में बिज़नेस लॉजिक पंक्ति योग फिर से गणित करता है और क्रेडिट सीमाएँ जाँचता है। डेटा स्वाभाविक रूप से सारणीबद्ध है: स्क्रीन पंक्तियाँ दिखाती है, डेटाबेस पंक्तियाँ संग्रहीत करता है, और अधिकांश नियम (“इस ग्राहक के लिए छूट वाली राशियों का योग करो”) सेट-उन्मुख हैं।

अगर आप इसे एक [डोमेन मॉडल](../डोमेन-मॉडल/) के साथ बनाते हैं, तो आप ऑर्डर और पंक्तियों के लिए क्लास लिखते हैं, उन्हें एक [डेटा मैपर](../डेटा-मैपर/) से मैप करते हैं, और grid के लिए वापस पंक्तियों में बदलते हैं। यह उस लॉजिक के लिए बहुत सारी मशीनरी है जो ज़्यादातर कॉलम पर अंकगणित है।

अगर आप इसके बजाय एक कच्चे डेटाबेस cursor से पंक्तियाँ पढ़ते हैं, तो आप दूसरी समस्याओं से टकराते हैं। एक forward-only JDBC `ResultSet` जैसा cursor एक खुले connection से बँधा है, इसलिए आप इसे तब तक नहीं रख सकते जब तक एक उपयोगकर्ता पाँच मिनट संपादन करता है। यह केवल-पठन है या अटपटे ढंग से अपडेट योग्य। यह याद नहीं रखता कि उपयोगकर्ता ने कौन सी पंक्तियाँ बदलीं, इसलिए सहेजने के समय आप या तो हर पंक्ति फिर से लिखते हैं या हाथ से diff करते हैं। और योग गणित करने वाला बिज़नेस लॉजिक उस driver API के विरुद्ध लिखा जाना होगा जिसे आपने संयोग से उपयोग किया।

आप बीच में कुछ चाहते हैं: एक टेबल-आकार का ऑब्जेक्ट जिसे आप एक क्वेरी से भर सकें, डिस्कनेक्ट कर सकें, grid और बिज़नेस लॉजिक को दे सकें, और बाद में डेटाबेस से मिला सकें।

## संदर्भ और प्रभावी कारक

- **लॉजिक सारणीबद्ध है।** कॉलम पर सेट ऑपरेशन स्वाभाविक हैं; ऑब्जेक्ट ग्राफ़ थोड़ा जोड़ते हैं।
- **connections दुर्लभ हैं।** आप एक उपयोगकर्ता के संपादन session की अवधि तक एक डेटाबेस connection नहीं रख सकते।
- **यूज़र इंटरफ़ेस टूल टेबल चाहते हैं।** डेटा-बाउंड grids, रिपोर्ट, और spreadsheets पंक्तियों और कॉलम को सीधे उपभोग करते हैं।
- **बदलाव ट्रैक होने चाहिए।** सहेजना केवल वे inserts, updates, और deletes जारी करना चाहिए जो वास्तव में हुए।
- **स्कीमा coupling।** टेबल को दर्शाने वाली एक संरचना हर कॉलर को कॉलम नामों पर निर्भर बनाती है, इसलिए एक स्कीमा बदलाव बाहर लहराता है।
- **टाइपिंग।** string से सामान्य कॉलम पहुँच लचीली और त्रुटि-प्रवण है; जनरेटेड टाइप्ड आवरण सुरक्षित हैं और टूलिंग चाहते हैं।

## समाधान

एक क्लास बनाएँ (या अपने प्लेटफ़ॉर्म से अपनाएँ) जो टेबल का एक संग्रह रखती है, हर एक कॉलम स्कीमा और पंक्तियों की एक सूची के साथ। इसे एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) के ज़रिए एक क्वेरी से भरें, फिर connection बंद करें। डेटा के साथ काम करने वाला कोड record set के इंटरफ़ेस के ज़रिए कॉलम मान पढ़ता और लिखता है। हर पंक्ति अपने मूल मान और एक स्टेट फ़्लैग (अपरिवर्तित, जोड़ा, संशोधित, डिलीट) रखती है, इसलिए record set अपना ही एक छोटा [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) बनकर काम करता है: जब आप सहेजते हैं, तो gateway बदलाव माँगता है और केवल वही लिखता है।

Fowler का PoEAA दो गुणों पर ज़ोर देता है। पहला, record set को ठीक एक क्वेरी परिणाम जैसा दिखना चाहिए, ताकि सामान्य टूल (grids, रिपोर्टिंग, export) आपके डोमेन को जाने बिना इसे उपभोग कर सकें। दूसरा, इसे डेटा सोर्स से डिस्कनेक्ट करना और मेमोरी में संभालना आसान होना चाहिए। वे एक अंतर्निहित इंटरफ़ेस (`row["discount"]`) को एक स्पष्ट (`row.discount`) से भी अलग करते हैं, और जहाँ प्लेटफ़ॉर्म इसे जनरेट कर सके वहाँ स्पष्ट, टाइप्ड पहुँच को प्राथमिकता देते हैं।

प्रतिभागी:

- **Record Set**: एक या अधिक टेबल का container, स्कीमा और बदलाव ट्रैकिंग के साथ।
- **Row**: वर्तमान मान, मूल मान, और एक स्टेट फ़्लैग।
- **Table Data Gateway**: क्वेरी चलाता है जो record set भरती हैं और उसके बदलाव वापस लागू करता है।
- **Table Module** या **Transaction Script**: बिज़नेस लॉजिक जो record set पढ़ता और संपादित करता है।
- **प्रस्तुति**: record set से सीधे बँधे grids और फ़ॉर्म।

## संरचना

```mermaid
sequenceDiagram
    participant UI as Order grid
    participant TM as OrderLinesModule
    participant RS as Record Set
    participant GW as OrderLineGateway
    participant DB as Database
    UI->>GW: loadOpenLines(customerId)
    GW->>DB: SELECT ... FROM order_lines
    DB-->>GW: rows
    GW-->>RS: fill and disconnect
    UI->>RS: edit quantity, delete row, add row
    UI->>TM: recalculate(rs)
    TM->>RS: write line totals
    UI->>GW: save(rs)
    GW->>RS: getChanges()
    GW->>DB: INSERT / UPDATE / DELETE (only changed rows)
    GW->>RS: acceptChanges()
```

gateway एकमात्र प्रतिभागी है जो डेटाबेस को छूता है। लोड और सहेजने के बीच record set एक सामान्य इन-मेमोरी ऑब्जेक्ट है: grid इसे संपादित करता है, मॉड्यूल इस पर गणित करता है, और कोई connection नहीं रखता।

## उदाहरण

बदलाव ट्रैकिंग वाला एक न्यूनतम टाइप्ड record set, एक gateway जो इसे भरता और सहेजता है, और एक Table Module जो छूट नियम लागू करता है। डेटाबेस क्लाइंट `query(text, params)` मेथड वाला कोई भी driver है, जैसा `pg` देता है।

```typescript
// record-set.ts
export type RowState = "unchanged" | "added" | "modified" | "deleted";

export class Row<T extends object> {
  private current: T;
  private original: T | undefined;
  state: RowState;

  constructor(values: T, state: RowState = "unchanged") {
    this.current = { ...values };
    this.original = state === "added" ? undefined : { ...values };
    this.state = state;
  }

  get<K extends keyof T>(column: K): T[K] {
    return this.current[column];
  }

  set<K extends keyof T>(column: K, value: T[K]): void {
    if (this.state === "deleted") throw new Error("cannot edit a deleted row");
    if (this.current[column] === value) return;
    this.current = { ...this.current, [column]: value };
    if (this.state === "unchanged") this.state = "modified";
  }

  delete(): void {
    this.state = "deleted";
  }

  values(): Readonly<T> {
    return this.current;
  }

  originalValues(): Readonly<T> | undefined {
    return this.original;
  }

  accept(): void {
    this.original = { ...this.current };
    this.state = "unchanged";
  }
}

export class RecordSet<T extends object> {
  private rows: Row<T>[] = [];

  constructor(readonly tableName: string, readonly columns: readonly (keyof T & string)[]) {}

  static fill<T extends object>(table: string, columns: readonly (keyof T & string)[], data: T[]): RecordSet<T> {
    const rs = new RecordSet<T>(table, columns);
    rs.rows = data.map((d) => new Row(d));
    return rs;
  }

  add(values: T): Row<T> {
    const row = new Row(values, "added");
    this.rows.push(row);
    return row;
  }

  /** Rows a user or grid should see: everything not deleted. */
  visible(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "deleted");
  }

  getChanges(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "unchanged");
  }

  acceptChanges(): void {
    this.rows = this.rows.filter((r) => r.state !== "deleted");
    for (const r of this.rows) r.accept();
  }
}
```

gateway record set भरता है, फिर केवल वही वापस लिखता है जो बदला। updates मूल `version` जाँचते हैं ताकि एक समवर्ती संपादन चुपचाप अधिलेखित होने के बजाय पहचाना जाए।

```typescript
// order-line-gateway.ts
import { RecordSet } from "./record-set.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface OrderLine {
  id: string;
  orderId: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountPct: number;
  lineTotalCents: number;
  version: number;
}

const COLUMNS = ["id", "orderId", "sku", "quantity", "unitPriceCents", "discountPct", "lineTotalCents", "version"] as const;

export class OrderLineGateway {
  constructor(private readonly db: Db) {}

  async loadOpenLines(customerId: string): Promise<RecordSet<OrderLine>> {
    const { rows } = await this.db.query<OrderLine>(
      `SELECT l.id, l.order_id AS "orderId", l.sku, l.quantity,
              l.unit_price_cents AS "unitPriceCents", l.discount_pct AS "discountPct",
              l.line_total_cents AS "lineTotalCents", l.version
         FROM order_lines l JOIN orders o ON o.id = l.order_id
        WHERE o.customer_id = $1 AND o.status = 'open'`,
      [customerId],
    );
    return RecordSet.fill("order_lines", COLUMNS, rows);
  }

  async save(rs: RecordSet<OrderLine>): Promise<void> {
    await this.db.query("BEGIN");
    try {
      for (const row of rs.getChanges()) {
        const v = row.values();
        if (row.state === "added") {
          await this.db.query(
            `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents, discount_pct, line_total_cents, version)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
            [v.id, v.orderId, v.sku, v.quantity, v.unitPriceCents, v.discountPct, v.lineTotalCents],
          );
        } else if (row.state === "modified") {
          const res = await this.db.query(
            `UPDATE order_lines SET quantity = $1, discount_pct = $2, line_total_cents = $3, version = version + 1
              WHERE id = $4 AND version = $5`,
            [v.quantity, v.discountPct, v.lineTotalCents, v.id, row.originalValues()!.version],
          );
          if (res.rowCount !== 1) throw new Error(`order line ${v.id} was changed by someone else`);
        } else if (row.state === "deleted" && row.originalValues()) {
          // rows added and deleted in the same session never reached the database
          await this.db.query("DELETE FROM order_lines WHERE id = $1 AND version = $2", [v.id, row.originalValues()!.version]);
        }
      }
      await this.db.query("COMMIT");
      rs.acceptChanges();
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
  }
}
```

बिज़नेस लॉजिक एक Table Module है जो एक साथ पूरे सेट पर काम करता है:

```typescript
// order-lines-module.ts
import { RecordSet } from "./record-set.js";
import { OrderLine, OrderLineGateway } from "./order-line-gateway.js";

export class OrderLinesModule {
  constructor(private readonly lines: RecordSet<OrderLine>) {}

  /** Volume discount: 5% off any line of 100 units or more. */
  applyVolumeDiscounts(): void {
    for (const row of this.lines.visible()) {
      if (row.get("quantity") >= 100 && row.get("discountPct") < 5) row.set("discountPct", 5);
    }
  }

  recalculateTotals(): void {
    for (const row of this.lines.visible()) {
      const gross = row.get("quantity") * row.get("unitPriceCents");
      row.set("lineTotalCents", Math.round(gross * (1 - row.get("discountPct") / 100)));
    }
  }

  openBalanceCents(): number {
    return this.lines.visible().reduce((sum, r) => sum + r.get("lineTotalCents"), 0);
  }
}

// usage in an application service
export async function updateOpenOrders(
  gateway: OrderLineGateway,
  customerId: string,
  edits: { lineId: string; quantity: number }[],
  creditLimitCents: number,
): Promise<number> {
  const lines = await gateway.loadOpenLines(customerId); // connection released here
  for (const e of edits) {
    const row = lines.visible().find((r) => r.get("id") === e.lineId);
    if (row) row.set("quantity", e.quantity);
  }
  const module = new OrderLinesModule(lines);
  module.applyVolumeDiscounts();
  module.recalculateTotals();
  const balance = module.openBalanceCents();
  if (balance > creditLimitCents) throw new Error("edit would exceed the customer's credit limit");
  await gateway.save(lines); // only changed rows are written
  return balance;
}
```

टाइप्ड `get` और `set` आपको Fowler का स्पष्ट इंटरफ़ेस देते हैं: एक ग़लत वर्तनी वाला कॉलम नाम एक compile त्रुटि है, रन-टाइम `undefined` नहीं।

## कब उपयोग करें

- आपका बिज़नेस लॉजिक [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) या [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) के रूप में व्यवस्थित है और ज़्यादातर पंक्तियों के सेट पर काम करता है।
- आपके प्लेटफ़ॉर्म में मज़बूत record set सपोर्ट (ADO.NET, Delphi, Java `RowSet`) और डेटा-जागरूक UI controls हैं जो उससे बँधते हैं।
- उपयोगकर्ता grids में सारणीबद्ध डेटा संपादित करते हैं और batches में सहेजते हैं, और आप केवल वास्तविक बदलाव लिखे जाना चाहते हैं।
- आपको परतों के बीच या रिपोर्टिंग और export टूल तक क्वेरी परिणाम ले जाने के लिए एक सामान्य, स्कीमा-आकार का container चाहिए।
- डेटा देखे या संपादित किए जाने के दौरान आपको डेटाबेस connection छोड़ना होगा।

## कब उपयोग न करें

- डोमेन लॉजिक समृद्ध है, ऐसे व्यवहार के साथ जो entities पर आता है और ऑब्जेक्ट ग्राफ़ में फैले invariants के साथ। एक [डेटा मैपर](../डेटा-मैपर/) के साथ एक [डोमेन मॉडल](../डोमेन-मॉडल/) उपयोग करें।
- हर पंक्ति का अपना अर्थपूर्ण व्यवहार है और लॉजिक सरल है: [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) या [रो डेटा गेटवे](../रो-डेटा-गेटवे/) कोड को डेटा के पास रखते हैं।
- आप एक सर्विस सीमा के पार ऐसे क्लाइंट को डेटा भेज रहे हैं जिन्हें आप नियंत्रित नहीं करते। एक उद्देश्य-निर्मित [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) एक स्थिर contract देता है; एक record set आपका टेबल स्कीमा लीक करता है।
- आपको केवल एक बड़े परिणाम को एक बार stream करना है। एक forward-only cursor हर पंक्ति को साकार करने से कहीं कम मेमोरी उपयोग करता है।
- आपकी भाषा और टूलिंग में कोई अच्छा record set सपोर्ट नहीं और आप एक अकेली स्क्रीन के लिए बदलाव ट्रैकिंग स्वयं लिख रहे होंगे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटाबेस को दर्शाता है, इसलिए मैपिंग तुच्छ है। | record set के हर उपयोगकर्ता को टेबल स्कीमा से जोड़ता है। |
| ऑफ़लाइन काम करता है: संपादनों के दौरान कोई connection नहीं रखा जाता। | पूरा परिणाम मेमोरी में रखता है। |
| अंतर्निहित बदलाव ट्रैकिंग केवल वही सहेजती है जो बदला। | सामान्य string-keyed पहुँच टाइप्ड आवरणों के बिना ग़लत करना आसान है। |
| सामान्य टूल (grids, रिपोर्ट, exports) इसे सीधे उपभोग करते हैं। | व्यवहार के पास पंक्तियों पर रहने की कोई स्वाभाविक जगह नहीं, इसलिए लॉजिक मॉड्यूल में फैलता है। |
| सेट-उन्मुख Table Module लॉजिक के साथ स्वाभाविक रूप से जुड़ता है। | सर्विस के बीच एक सार्वजनिक तार फ़ॉर्मेट के रूप में एक ख़राब फ़िट। |

केंद्रीय तनाव सुविधा बनाम coupling है। एक record set ठीक इसलिए सुविधाजनक है क्योंकि यह मेमोरी में डेटाबेस का आकार है: कोई मैपिंग नहीं, समृद्ध टूलिंग, मुफ़्त बदलाव ट्रैकिंग। वही गुण मतलब है कि आपकी प्रस्तुति, लॉजिक, और कभी-कभी आपके एकीकरण सभी कॉलम नाम जानते हैं। यह एक बैक-ऑफ़िस एप्लिकेशन के लिए अच्छा सौदा है जिसकी स्क्रीनें ही टेबल हैं; यह एक ऐसे डोमेन के लिए ख़राब है जहाँ मॉडल और स्कीमा को स्वतंत्र रूप से विकसित होना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्पष्ट इंटरफ़ेस को प्राथमिकता दें।** ADO.NET के टाइप्ड data sets और ऊपर का सामान्य `Row<T>` दोनों compile time पर कॉलम ग़लतियाँ पकड़ते हैं। अंतर्निहित, string-keyed पहुँच केवल सामान्य टूलिंग के लिए स्वीकार्य है।
- **मूल मान रखें।** वे gateway को [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) जाँचों के लिए सटीक `WHERE` clauses बनाने देते हैं और टकराव पर उपयोगकर्ताओं को “आपका मान बनाम उनका” दिखाने देते हैं।
- **सहेजते समय क्रम मायने रखता है।** एक record set में कई संबंधित टेबल के साथ, बच्चों से पहले माता-पिता insert करें और माता-पिता से पहले बच्चे डिलीट करें, ठीक जैसा एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) करता है।
- **आकार सीमित करें।** परिणामों को page करें या क्वेरी प्रतिबंधित करें; एक grid के लिए 200,000 पंक्तियाँ लोड करने वाला record set उपयोगकर्ता के scroll करने से बहुत पहले मेमोरी समाप्त कर देगा।
- **भरने को लॉजिक से अलग करें।** gateway SQL का मालिक है; मॉड्यूल नियमों के मालिक हैं। अगर बिज़नेस कोड record set के विरुद्ध क्वेरी बनाने लगे, तो वह एक gateway में बदल रहा है।
- **शाब्दिक डेटा से टेस्ट करें।** क्योंकि एक record set सादा डेटा है, टेस्ट `RecordSet.fill` और पंक्तियों की एक array से एक बना सकते हैं, बिना डेटाबेस के।

## ज्ञात उपयोग

- ADO.NET का `DataSet`, `DataTable`, और `DataRow`, `RowState`, `GetChanges`, और `AcceptChanges` के साथ, `DataAdapter` के ज़रिए अपडेट।
- Java का `javax.sql.rowset.CachedRowSet`, एक डिस्कनेक्टेड, scroll योग्य, अपडेट योग्य row set जो बदलावों को अपने डेटा सोर्स से वापस sync कर सकता है।
- Visual Basic और Active Server Pages एप्लिकेशन में क्लासिक ADO `Recordset` ऑब्जेक्ट, batch updates वाले डिस्कनेक्टेड recordsets सहित।
- Delphi का `TClientDataSet` (और बाद में FireDAC datasets), कई डेटा-जागरूक डेस्कटॉप एप्लिकेशन की रीढ़।

## संबंधित पैटर्न

- [टेबल मॉड्यूल](../टेबल-मॉड्यूल/): वह बिज़नेस लॉजिक शैली जिसकी सेवा के लिए एक record set डिज़ाइन किया गया था।
- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): क्वेरी से record sets भरता है और उनके बदलाव लागू करता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): बदलाव-ट्रैकिंग भूमिका जो एक record set अपनी पंक्तियों के लिए निभाता है।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): एक record set एक सामान्य DTO के रूप में काम कर सकता है; सर्विस सीमाओं के पार एक समर्पित DTO सुरक्षित है।
- [रो डेटा गेटवे](../रो-डेटा-गेटवे/): पूरे परिणाम के लिए एक संरचना के बजाय प्रति पंक्ति एक ऑब्जेक्ट।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): एक और प्रक्रियात्मक शैली जो अक्सर सीधे record sets पर काम करती है।
- [डोमेन मॉडल](../डोमेन-मॉडल/): विकल्प जब लॉजिक टेबल के लिए बहुत समृद्ध हो।
- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): परस्पर विरोधी संपादनों को पहचानने के लिए record set के मूल मान उपयोग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 18, “Base Patterns”, Record Set का वर्णन करता है; अध्याय 9 इसे Table Module के साथ दिखाता है। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Record Set”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft, “DataSets, DataTables, and DataViews”, ADO.NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/dataset-datatable-dataview/>
- Microsoft, “DataSet Class”, .NET API संदर्भ। <https://learn.microsoft.com/en-us/dotnet/api/system.data.dataset>
- Oracle, “CachedRowSet”, Java Platform SE 8 API दस्तावेज़ीकरण। <https://docs.oracle.com/javase/8/docs/api/javax/sql/rowset/CachedRowSet.html>
- Oracle, “ResultSet”, Java Platform SE 8 API दस्तावेज़ीकरण। <https://docs.oracle.com/javase/8/docs/api/java/sql/ResultSet.html>
- Wikipedia, “Recordset”। <https://en.wikipedia.org/wiki/Recordset>
- Wikipedia, “ADO.NET”। <https://en.wikipedia.org/wiki/ADO.NET>

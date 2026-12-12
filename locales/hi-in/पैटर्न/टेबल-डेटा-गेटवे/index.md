---
title: टेबल डेटा गेटवे
slug: टेबल-डेटा-गेटवे
category: enterprise-application
kind: pattern
summary: हर डेटाबेस टेबल के लिए एक ऑब्जेक्ट जो उस टेबल का सारा SQL रखता है, और find, insert, update और delete मेथड देता है जो सादा डेटा लेती और लौटाती हैं।
aliases:
  - टेबल डेटा गेटवे
  - डेटा एक्सेस ऑब्जेक्ट
  - Data Access Object
  - DAO
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - रो-डेटा-गेटवे
  - एक्टिव-रिकॉर्ड
  - डेटा-मैपर
  - रिपॉज़िटरी
  - गेटवे
  - टेबल-मॉड्यूल
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - रिकॉर्ड-सेट
---
# टेबल डेटा गेटवे

## सारांश

एक table data gateway एक अकेला ऑब्जेक्ट है जो जानता है कि एक डेटाबेस टेबल से कैसे बात करनी है। यह उस टेबल के हर SQL कथन को `findById`, `findByCustomer`, `insert`, और `updateStatus` जैसी मेथड के पीछे रखता है, और सादा डेटा अंदर और बाहर भेजता है। हर टेबल के लिए एक गेटवे इंस्टेंस है, हर पंक्ति के लिए एक नहीं, और इसमें कोई बिज़नेस लॉजिक नहीं। बाकी एप्लिकेशन उस टेबल के लिए कभी सीधे SQL नहीं लिखता।

## अन्य नाम

Data Access Object (DAO), Core J2EE patterns कैटलॉग से, एक निकट संबंधी है और व्यवहार में अक्सर वही अर्थ रखता है। Wikipedia पर [data access object](https://en.wikipedia.org/wiki/Data_access_object) देखें।

## उद्देश्य

हर टेबल को एक गेटवे देकर जो उस तक सारी पहुँच को समाहित करता है, SQL को एप्लिकेशन लॉजिक से अलग करें, ताकि क्वेरी एक बार लिखी जाएँ, एक जगह समीक्षित और ट्यून की जा सकें, और टेस्ट में एक नकली से बदली जा सकें।

## समस्या

आपको [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) के रूप में लिखी एक शिपिंग सर्विस विरासत में मिलती है। हर स्क्रिप्ट अपना SQL बनाती है: एक स्क्रिप्ट ऑर्डर के अनुसार शिपमेंट चुनती है, दूसरी कैरियर और स्थिति के अनुसार, तीसरी ट्रैकिंग नंबर अपडेट करती है, और एडमिन स्क्रीन का थोड़े अलग कॉलम के साथ अपना select है। कॉलम `carrier_ref` का नाम पिछले महीने `tracking_number` रखा गया, और आठ में से तीन क्वेरी प्रोडक्शन में टूट गईं क्योंकि किसी ने उन्हें नहीं खोजा।

और भी समस्याएँ हैं। एक स्क्रिप्ट string जोड़कर एक `WHERE` clause बनाती है, [SQL injection](https://en.wikipedia.org/wiki/SQL_injection) के लिए एक खुला दरवाज़ा। डेटाबेस प्रशासक एक इंडेक्स जोड़ना चाहता है और पूछता है कि कौन सी क्वेरी `shipments` टेबल को छूती हैं; कोई पूर्ण-पाठ सर्च के बिना उत्तर नहीं दे सकता। और स्क्रिप्ट के unit tests को एक वास्तविक डेटाबेस चाहिए, क्योंकि SQL लॉजिक में बुना हुआ है।

आप हर टेबल का SQL एक जगह चाहते हैं, एक इंटरफ़ेस के पीछे जिसे स्क्रिप्ट कॉल कर सकें, एक पूरी object-relational मैपिंग परत के लिए प्रतिबद्ध हुए बिना।

## संदर्भ और प्रभावी कारक

- **SQL एक अलग भाषा है।** इसे बिज़नेस कोड में मिलाना दोनों को पढ़ना और समीक्षा करना कठिन बनाता है।
- **क्वेरी खोजने योग्य होनी चाहिए।** स्कीमा बदलाव, इंडेक्स ट्यूनिंग, और सुरक्षा समीक्षाओं को एक टेबल को छूने वाला हर कथन देखना होता है।
- **लॉजिक को भंडारण की परवाह नहीं होनी चाहिए।** स्क्रिप्ट और मॉड्यूल “इस कैरियर के खुले शिपमेंट” चाहते हैं, एक `SELECT` string नहीं।
- **सरलता मायने रखती है।** प्रक्रियाओं या रिकॉर्ड सेट के आसपास व्यवस्थित एक कोडबेस के लिए एक पूरी मैपिंग परत बहुत भारी है।
- **टेस्ट को सीमाएँ चाहिए।** डेटा एक्सेस को एक इन-मेमोरी नकली से बदलना आसान होना चाहिए।
- **टेबल ऑब्जेक्ट नहीं हैं।** गेटवे टेबल के आकार को प्रतिबिंबित करता है; यह व्यवहार मॉडल करने की कोशिश नहीं करता।

## समाधान

हर टेबल (या view, या stored procedure समूह) के लिए एक क्लास बनाएँ। उस टेबल के विरुद्ध एप्लिकेशन को चाहिए हर क्वेरी और कमांड के लिए इसे मेथड दें। हर मेथड सरल पैरामीटर (ids, फ़िल्टर मान, सादे डेटा ऑब्जेक्ट) लेती है और सादा डेटा लौटाती है: पंक्ति ऑब्जेक्ट का एक ऐरे, एक अकेली पंक्ति, एक [रिकॉर्ड सेट](../रिकॉर्ड-सेट/), या प्रभावित पंक्तियों की गिनती। सारा SQL, पैरामीटर बाइंडिंग, और कॉलम-से-फ़ील्ड अनुवाद गेटवे के अंदर रहता है। गेटवे अपने कनेक्शन के अलावा स्टेटलेस है, इसलिए एक इंस्टेंस पूरे एप्लिकेशन की सेवा कर सकता है।

प्रतिभागी ये हैं:

- **Table data gateway**: `ShipmentGateway`, `findById`, `findOpenByCarrier`, `insert`, `markDelivered`, इत्यादि के साथ।
- **पंक्ति टाइप**: एक क्वेरी जो लौटाती है उसके लिए एक सादी डेटा संरचना। इसका कोई व्यवहार नहीं।
- **कनेक्शन या ट्रांज़ैक्शन**: पास या इंजेक्ट किया गया, ताकि कॉलर ट्रांज़ैक्शन सीमा नियंत्रित करें।
- **कॉलर**: transaction scripts, [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) क्लास, या एक [सर्विस लेयर](../सर्विस-लेयर/)।

यह इस कैटलॉग के पड़ोसियों से कैसे भिन्न है:

- एक [रो डेटा गेटवे](../रो-डेटा-गेटवे/) में हर पंक्ति के लिए एक ऑब्जेक्ट है, एक अलग क्लास पर finders के साथ; table data gateway में हर टेबल के लिए एक ऑब्जेक्ट है और सादा डेटा लौटाता है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) SQL और बिज़नेस लॉजिक को एक ही हर-पंक्ति ऑब्जेक्ट पर रखता है; table data gateway में बिल्कुल कोई बिज़नेस लॉजिक नहीं।
- एक [डेटा मैपर](../डेटा-मैपर/) समृद्ध डोमेन ऑब्जेक्ट और टेबल के बीच डेटा ले जाता है, दोनों को एक-दूसरे से अनजान रखते हुए; table data gateway डोमेन ऑब्जेक्ट के बारे में कुछ नहीं जानता।
- एक [रिपॉज़िटरी](../रिपॉज़िटरी/) डोमेन aggregates का एक संग्रह प्रस्तुत करता है; table data gateway एक टेबल प्रस्तुत करता है।
- [गेटवे](../गेटवे/) किसी भी बाहरी संसाधन को लपेटने का सामान्य पैटर्न है; यह एक डेटाबेस टेबल के लिए विशेषीकृत संस्करण है।

## संरचना

```mermaid
classDiagram
    class ShipmentGateway {
      +findById(id) ShipmentRow
      +findOpenByCarrier(carrier) ShipmentRow[]
      +insert(row) void
      +markDelivered(id, at) number
    }
    class ShipmentRow {
      id
      orderId
      carrier
      trackingNumber
      status
    }
    class DispatchScript
    class TrackingScript
    DispatchScript --> ShipmentGateway
    TrackingScript --> ShipmentGateway
    ShipmentGateway ..> ShipmentRow : returns
    ShipmentGateway --> Database
```

स्क्रिप्ट गेटवे मेथड कॉल करती हैं और `ShipmentRow` मान प्राप्त करती हैं। गेटवे एकमात्र क्लास है जो टेबल और कॉलम नाम जानती है। जब स्कीमा बदलता है, तो आप एक क्लास और उसके टेस्ट बदलते हैं।

## उदाहरण

```typescript
// Minimal SQL client; pg, mysql2, or a query builder would provide the real one.
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "lost";

export interface ShipmentRow {
  id: string;
  orderId: string;
  carrier: string;
  trackingNumber: string | null;
  status: ShipmentStatus;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

const COLUMNS = `id, order_id AS "orderId", carrier, tracking_number AS "trackingNumber",
  status, shipped_at AS "shippedAt", delivered_at AS "deliveredAt"`;

export class ShipmentGateway {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<ShipmentRow | null> {
    const { rows } = await this.db.query<ShipmentRow>(`SELECT ${COLUMNS} FROM shipments WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async findByOrder(orderId: string): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments WHERE order_id = $1 ORDER BY shipped_at NULLS LAST`,
      [orderId],
    );
    return rows;
  }

  async findOpenByCarrier(carrier: string, limit = 500): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments
        WHERE carrier = $1 AND status IN ('pending', 'in_transit')
        ORDER BY shipped_at LIMIT $2`,
      [carrier, limit],
    );
    return rows;
  }

  async insert(row: Omit<ShipmentRow, "deliveredAt">): Promise<void> {
    await this.db.query(
      `INSERT INTO shipments (id, order_id, carrier, tracking_number, status, shipped_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.id, row.orderId, row.carrier, row.trackingNumber, row.status, row.shippedAt],
    );
  }

  async updateTracking(id: string, trackingNumber: string, shippedAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET tracking_number = $2, status = 'in_transit', shipped_at = $3
        WHERE id = $1 AND status = 'pending'`,
      [id, trackingNumber, shippedAt],
    );
    return rowCount;
  }

  /** Returns the number of rows changed, so callers can detect a lost race. */
  async markDelivered(id: string, deliveredAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET status = 'delivered', delivered_at = $2
        WHERE id = $1 AND status = 'in_transit'`,
      [id, deliveredAt],
    );
    return rowCount;
  }
}
```

एक कैरियर के ट्रैकिंग फ़ीड को प्रोसेस करने वाली एक transaction script गेटवे का उपयोग करती है और कभी SQL नहीं छूती:

```typescript
interface CarrierEvent { trackingNumber: string; shipmentId: string; type: "delivered" | "lost"; at: Date }

export async function applyCarrierEvents(
  shipments: ShipmentGateway,
  events: CarrierEvent[],
): Promise<{ applied: number; skipped: string[] }> {
  let applied = 0;
  const skipped: string[] = [];

  for (const event of events) {
    if (event.type !== "delivered") {
      skipped.push(event.shipmentId);
      continue;
    }
    const changed = await shipments.markDelivered(event.shipmentId, event.at);
    if (changed === 1) applied++;
    else skipped.push(event.shipmentId); // unknown id, or not in transit
  }
  return { applied, skipped };
}

// In tests, a fake gateway stands in for the database.
class FakeShipmentGateway extends ShipmentGateway {
  delivered = new Map<string, Date>();
  constructor(private readonly inTransit: Set<string>) {
    super({ query: async () => ({ rows: [], rowCount: 0 }) });
  }
  override async markDelivered(id: string, at: Date): Promise<number> {
    if (!this.inTransit.has(id)) return 0;
    this.inTransit.delete(id);
    this.delivered.set(id, at);
    return 1;
  }
}
```

`shipments` के लिए सभी आठ क्वेरी अब `ShipmentGateway` में रहती हैं। एक कॉलम का नाम बदलना एक-फ़ाइल बदलाव है, हर कथन string जोड़ने के बजाय बँधे पैरामीटर का उपयोग करता है, और डेटाबेस प्रशासक यह देखने के लिए क्लास पढ़ सकता है कि कौन से इंडेक्स मायने रखते हैं। गेटवे अपडेट से पंक्ति गिनती लौटाता है ताकि स्क्रिप्ट देख सके कि कब एक सशर्त अपडेट मेल नहीं खाया, जो समवर्ती बदलावों के विरुद्ध एक सरल और प्रभावी रक्षक है।

## कब उपयोग करें

- आपका डोमेन लॉजिक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) या [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) के रूप में लिखा है और आप उसमें से SQL बाहर चाहते हैं।
- आप हाथ से SQL लिखना पसंद करते हैं (प्रदर्शन, स्पष्टता, या डेटाबेस-विशिष्ट फ़ीचर के लिए) लेकिन उसे व्यवस्थित चाहते हैं।
- प्लेटफ़ॉर्म स्वाभाविक रूप से रिकॉर्ड सेट या सादे पंक्ति ऑब्जेक्ट के साथ काम करता है, इसलिए मैप करने के लिए कोई डोमेन ऑब्जेक्ट नहीं।
- आपको डेटाबेस के बिना बिज़नेस लॉजिक टेस्ट करने के लिए एक सीमा चाहिए।
- आप stored procedures या views को लपेट रहे हैं और हर समूह को एक टाइप्ड इंटरफ़ेस के ज़रिए उजागर करना चाहते हैं।

## कब उपयोग न करें

- आपके पास एक समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/) है। एक [डेटा मैपर](../डेटा-मैपर/) या [रिपॉज़िटरी](../रिपॉज़िटरी/) बेहतर फ़िट है, क्योंकि एक टेबल गेटवे आपकी सर्विस को हर जगह हाथ से पंक्तियों को ऑब्जेक्ट में अनुवाद करने के लिए मजबूर करेगा।
- आपका लॉजिक स्वाभाविक रूप से हर-पंक्ति है और आप हर रिकॉर्ड के लिए एक ऑब्जेक्ट चाहते हैं; [रो डेटा गेटवे](../रो-डेटा-गेटवे/) या [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) पर विचार करें।
- एक object-relational mapper या query builder आपको पहले से टाइप्ड, संयोज्य क्वेरी देता है, और उसे फिर से लपेटना बिना लाभ की एक परत जोड़ता है।
- क्वेरी ज़्यादातर कई टेबल में तदर्थ रिपोर्टिंग हैं; एक हर-टेबल गेटवे ग़लत इकाई है, और एक [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/) या समर्पित read model बेहतर फ़िट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक टेबल का सारा SQL एक खोजने योग्य, समीक्षा योग्य जगह में | टेबल संरचना को प्रतिबिंबित करता है, इसलिए कॉलरों से स्कीमा नहीं छिपाता |
| बहुत सरल: कोई मैपिंग मेटाडेटा नहीं, कोई पहचान ट्रैकिंग नहीं | कॉलर पंक्तियाँ संभालते हैं, व्यवहार-समृद्ध ऑब्जेक्ट नहीं |
| हाथ से ट्यून किए SQL और डेटाबेस-विशिष्ट फ़ीचर के साथ काम करता है | क्वेरी रूपों के बढ़ने पर finder मेथड गुणा होती हैं |
| टेस्ट में नकली बनाना आसान | क्रॉस-टेबल क्वेरी किसी अकेले गेटवे की नहीं होतीं |
| प्रक्रियात्मक और रिकॉर्ड-सेट कोड शैलियों में फ़िट होता है | कोई अंतर्निहित बदलाव ट्रैकिंग या [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) नहीं |

केंद्रीय तनाव सरलता और एब्स्ट्रैक्शन के बीच है। एक table data gateway एक डेटाबेस पर लगभग सबसे पतली उपयोगी परत है: यह SQL छिपाता है, संरचना नहीं। यह ठीक वही है जो Transaction Script और Table Module कोड को चाहिए, और ठीक वह जो एक Domain Model को नहीं, क्योंकि डोमेन ऑब्जेक्ट चाहता है, पंक्तियाँ नहीं। दूसरा दबाव मेथड फैलाव है: हर नया फ़िल्टर एक नया finder बनने की प्रवृत्ति रखता है। finders को वास्तविक उपयोग मामलों के नाम पर रखें, और जब संयोजन विस्फोट करें, तो `findByCarrierAndStatusAndDateRange` जोड़ने के बजाय एक छोटा मानदंड ऑब्जेक्ट स्वीकार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा पैरामीटर बाँधें।** [prepared statements](https://en.wikipedia.org/wiki/Prepared_statement) या ड्राइवर के placeholders उपयोग करें। एक गेटवे इसे लागू करने की स्वाभाविक जगह है।
- **कॉलरों को ट्रांज़ैक्शन का मालिक होने दें।** कॉलर से एक कनेक्शन या ट्रांज़ैक्शन स्वीकार करें, या हर unit of work के लिए निर्माण पर प्राप्त करें, ताकि कई गेटवे एक ट्रांज़ैक्शन में भाग ले सकें।
- **सादा डेटा लौटाएँ।** टाइप्ड ऑब्जेक्ट, ऐरे, या रिकॉर्ड सेट के रूप में पंक्तियाँ। ड्राइवर-विशिष्ट टाइप लौटाने से बचें जो डेटाबेस लाइब्रेरी को रिसाते हैं।
- **कॉलम नाम एक बार मैप करें।** गेटवे में कॉलम aliases या एक छोटा मैपिंग फ़ंक्शन उपयोग करें ताकि कॉलर सुसंगत फ़ील्ड नाम देखें।
- **प्रभावित पंक्तियाँ रिपोर्ट करें।** अपडेट से गिनती लौटाना कॉलरों को एक अतिरिक्त पठन के बिना races और गायब पंक्तियाँ पहचानने देता है।
- **गेटवे का इंटीग्रेशन टेस्ट करें।** हर गेटवे को एक वास्तविक डेटाबेस इंजन (अक्सर एक कंटेनर में) के विरुद्ध टेस्ट करें, और उसके ऊपर के लॉजिक के लिए नकली उपयोग करें।
- **एक टेबल, ढीले ढंग से।** एक गेटवे एक view या stored procedures के एक समूह को भी लपेट सकता है, और एक लुकअप टेबल को join करने वाली क्वेरी आमतौर पर उस मुख्य टेबल के गेटवे में रहती है जिसकी वह सेवा करती है।

## ज्ञात उपयोग

- Core J2EE Patterns कैटलॉग से DAO पैटर्न, JDBC के साथ Java एप्लिकेशन में व्यापक रूप से उपयोग।
- Spring का `JdbcTemplate` और Microsoft की ADO.NET `TableAdapter` क्लास टेबल गेटवे के लिए आम निर्माण खंड हैं।
- `pg`, Knex, या Kysely पर बने कई Node.js कोडबेस अपनी क्वेरी को हर टेबल के लिए एक मॉड्यूल में व्यवस्थित करते हैं, जो यही पैटर्न है।

## संबंधित पैटर्न

- [रो डेटा गेटवे](../रो-डेटा-गेटवे/): हर टेबल के बजाय हर पंक्ति के लिए एक ऑब्जेक्ट।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): बिज़नेस लॉजिक जोड़ा गया एक पंक्ति गेटवे।
- [डेटा मैपर](../डेटा-मैपर/): समृद्ध डोमेन ऑब्जेक्ट को टेबल से मैप करता है; इसे एक डोमेन मॉडल के साथ उपयोग करें।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): डोमेन aggregates पर एक संग्रह-जैसा इंटरफ़ेस, अक्सर mappers के ऊपर बना।
- [गेटवे](../गेटवे/): वह सामान्य पैटर्न जिसे यह विशेषीकृत करता है।
- [टेबल मॉड्यूल](../टेबल-मॉड्यूल/): इसका स्वाभाविक साथी, एक गेटवे द्वारा लौटाए गए रिकॉर्ड सेट का उपभोग करता है।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): एक और आम कॉलर।
- [रिकॉर्ड सेट](../रिकॉर्ड-सेट/): रिकॉर्ड-सेट प्लेटफ़ॉर्म पर एक सामान्य रिटर्न टाइप।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 10, “Data Source Architectural Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Table Data Gateway”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/tableDataGateway.html>
- Martin Fowler, “Gateway”, martinfowler.com, 2021। <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003। Data Access Object पैटर्न।
- Spring Framework दस्तावेज़ीकरण, “Using the JDBC Core Classes to Control Basic JDBC Processing and Error Handling”। <https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html>
- OWASP, “SQL Injection Prevention Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- Wikipedia, “Table data gateway”। <https://en.wikipedia.org/wiki/Table_data_gateway>
- Wikipedia, “Data access object”। <https://en.wikipedia.org/wiki/Data_access_object>

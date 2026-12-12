---
title: पेसिमिस्टिक ऑफ़लाइन लॉक
slug: पेसिमिस्टिक-ऑफ़लाइन-लॉक
category: enterprise-application
kind: pattern
summary: एक लंबे समय तक चलने वाले बिज़नेस ट्रांज़ैक्शन में टकराव रोकें, एक session को संपादन शुरू करने से पहले डेटा पर एक lock प्राप्त कराकर, ताकि एक समय में केवल एक session उस पर काम कर सके।
aliases:
  - पेसिमिस्टिक ऑफ़लाइन लॉक
  - check-out lock
  - संपादन lock
  - Pessimistic Offline Lock
  - Check-out Lock
  - Edit Lock
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - कोर्स-ग्रेन्ड-लॉक
  - इम्प्लिसिट-लॉक
  - लीज़
  - डिस्ट्रिब्यूटेड-लॉक
  - रीड-राइट-लॉक
  - सर्वर-सेशन-स्टेट
  - फ़ेंसिंग-टोकन
---
# पेसिमिस्टिक ऑफ़लाइन लॉक

## सारांश

एक Pessimistic Offline Lock एक बिज़नेस ट्रांज़ैक्शन से उस डेटा पर दावा करवाता है जिसे वह बदलना चाहता है, उसे लोड करने से पहले। locks एक एप्लिकेशन-प्रबंधित lock टेबल में दर्ज होते हैं जो अनुरोधों के बीच बची रहती है, इसलिए संपादन के लिए एक रिकॉर्ड खोलने वाला उपयोगकर्ता उसे तब तक रखता है जब तक वह सहेजे, रद्द करे, या lock का समय समाप्त न हो। कोई और जो इसे संपादित करने की कोशिश करता है, कोई प्रयास लगाने से पहले, तुरंत लौटा दिया जाता है, सहेजने के समय एक टकराव खोजने के बजाय।

## अन्य नाम

check-out lock, संपादन lock (edit lock)। यह डेटाबेस [record locking](https://en.wikipedia.org/wiki/Record_locking) का ऑफ़लाइन समकक्ष है, जो केवल एक सिस्टम ट्रांज़ैक्शन तक चलता है।

## उद्देश्य

कई अनुरोधों में फैले समवर्ती बिज़नेस ट्रांज़ैक्शन के बीच टकराव रोकें, एक समय में केवल एक बिज़नेस ट्रांज़ैक्शन को डेटा तक पहुँचने देकर, ताकि कोई session कभी ऐसा काम न करे जिसे वह commit न कर सके।

## समस्या

एक बीमा कंपनी के दावा समायोजक एक वेब एप्लिकेशन में क्षति दावों पर काम करते हैं। एक दावे की समीक्षा में 30 से 90 मिनट लगते हैं: समायोजक पुलिस रिपोर्ट पढ़ता है, तस्वीरें जाँचता है, मरम्मत के लिए पंक्ति-दर-पंक्ति अनुमान दर्ज करता है, पॉलिसी सीमाएँ लागू करता है, और अंत में एक भुगतान स्वीकृत करता है। एक ओलावृष्टि के बाद एक व्यस्त दिन पर, दावे बार-बार फिर से सौंपे जाते हैं, और दो समायोजक कभी-कभी एक ही दावा खोलते हैं।

टीम ने पहले [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) उपयोग किया। यह डिज़ाइन के अनुसार काम करता था: जब दूसरे समायोजक ने सहेजा, तो वर्ज़न जाँच विफल हुई और save अस्वीकार हुआ। लेकिन “डिज़ाइन के अनुसार” का मतलब था कि एक समायोजक ने विस्तृत अनुमानों का एक घंटा खोया और दूसरे समायोजक के संस्करण से फिर से शुरू करना पड़ा। तीसरी शिकायत के बाद, दावा प्रबंधक ने स्पष्ट व्यवहार माँगा: “अगर कोई और एक दावे पर काम कर रहा है, तो मुझे तब बताओ जब मैं उसे खोलूँ, तब नहीं जब मैं सहेजने की कोशिश करूँ।”

डेटाबेस locks वह नहीं दे सकते। एक `SELECT ... FOR UPDATE` lock केवल डेटाबेस ट्रांज़ैक्शन तक जीता है, और आप एक घंटे तक एक ट्रांज़ैक्शन खुला नहीं रख सकते जबकि कोई तस्वीरें देखता है। lock को अनुरोधों के बीच एप्लिकेशन द्वारा याद रखा जाना होगा।

## संदर्भ और प्रभावी कारक

- **टकराव संभावित या महँगे हैं।** खोया काम वास्तविक समय या पैसा लेता है, इसलिए देर से टकराव पहचानना अस्वीकार्य है।
- **बिज़नेस ट्रांज़ैक्शन लंबे हैं।** वे कई अनुरोधों और बहुत सारे मानवीय सोच समय में फैले हैं।
- **डेटाबेस ट्रांज़ैक्शन छोटे रहने चाहिए।** connections और डेटाबेस locks अनुरोधों के पार नहीं रखे जा सकते।
- **जीवंतता प्रभावित होती है।** आपके द्वारा रखा हर lock किसी और को रोकता है; एक भूला lock उन्हें अनिश्चित काल तक रोकता है।
- **Sessions ग़ायब हो जाते हैं।** ब्राउज़र बंद होते हैं, लैपटॉप सो जाते हैं, सर्वर restart होते हैं, और कोई “release” कॉल नहीं करता।
- **lock साझा होना चाहिए।** एक cluster में, हर एप्लिकेशन सर्वर को वही locks देखने हैं।

## समाधान

एक lock manager लाएँ जो दर्ज करता है कि कौन सा session किस lock योग्य आइटम का मालिक है, ऐसी जगह संग्रहीत जिसे हर एप्लिकेशन सर्वर देख सके, आमतौर पर उसी डेटाबेस में एक टेबल। एक बिज़नेस ट्रांज़ैक्शन जिस डेटा को संपादित करना चाहता है उसे लोड करने से पहले, वह lock manager से एक lock माँगता है। अगर lock मुक्त है, तो manager मालिक दर्ज करता है और बिज़नेस ट्रांज़ैक्शन आगे बढ़ता है। अगर कोई दूसरा session इसे रखता है, तो अनुरोध तुरंत एक स्पष्ट संदेश के साथ विफल होता है (“दावा 81723 को Priya 14:05 से संपादित कर रही है”)। जब बिज़नेस ट्रांज़ैक्शन commit होता है या छोड़ दिया जाता है, तो वह अपने locks छोड़ता है।

PoEAA तीन lock प्रकार वर्णित करता है। एक **अनन्य लेखन lock** केवल संपादन के लिए चाहिए; कोई भी अभी भी पढ़ सकता है। एक **अनन्य पठन lock** पढ़ने के लिए भी चाहिए, जब पुराना डेटा देखना स्वयं हानिकारक हो। एक **पठन/लेखन lock** कई समवर्ती पाठकों या एक लेखक को अनुमति देता है, जैसे एक [रीड-राइट लॉक](../रीड-राइट-लॉक/) में। अधिकांश एप्लिकेशन अनन्य लेखन lock चुनते हैं: यह सबसे सरल और सबसे कम प्रतिबंधात्मक है जो फिर भी खोया काम रोकता है।

Fowler protocol पर भी ज़ोर देते हैं: डेटा लोड करने से पहले lock प्राप्त करें (वरना आप एक ऐसा संस्करण लोड कर सकते हैं जो बदलने वाला है), तय करें कि आप क्या lock करते हैं (आमतौर पर एक ID, या [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/) के ज़रिए एक समूह), और तय करें कि locks कब छोड़े जाते हैं। क्योंकि sessions ग़ायब हो जाते हैं, locks को एक timeout चाहिए, जो व्यवहार में हर lock को एक [लीज़](../लीज़/) में बदल देता है।

प्रतिभागी:

- **Lock योग्य आइटम**: संरक्षित की जा रही चीज़, टाइप और ID से पहचानी गई।
- **Lock manager**: locks प्राप्त, जाँच, नवीनीकृत, और छोड़ता है; lock टेबल को छूने वाला एकमात्र कोड।
- **Lock टेबल**: मालिक, आइटम, और समाप्ति का साझा संग्रहण।
- **बिज़नेस ट्रांज़ैक्शन**: डेटा लोड करने से पहले locks प्राप्त करता है और समाप्त होने पर छोड़ता है।
- **मालिक पहचान**: एक session या उपयोगकर्ता ID जो locks को उन्हें रखने वाले बिज़नेस ट्रांज़ैक्शन से जोड़ती है।

## संरचना

```mermaid
sequenceDiagram
    participant P as Priya
    participant M as Marco
    participant App as Claims service
    participant LM as Lock manager
    participant DB as Database
    P->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session P)
    LM->>DB: INSERT lock row (expires 14:35)
    LM-->>App: granted
    App-->>P: claim loaded for editing
    M->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session M)
    LM->>DB: INSERT conflicts, holder is P
    LM-->>App: denied (held by Priya)
    App-->>M: read-only view, "Priya is editing"
    P->>App: approve payout
    App->>DB: save claim (checks Priya still holds lock)
    App->>LM: release(claim:81723, session P)
```

Marco को उसी क्षण पता चल जाता है जब वह दावा खोलता है, एक घंटे बाद नहीं। Priya का save लिखने से पहले सत्यापित करता है कि उसका lock अभी भी मान्य है (हो सकता है वह दोपहर के भोजन पर रहते समय समाप्त हो गया हो)।

## उदाहरण

PostgreSQL समर्थित एक lock manager, lock योग्य आइटम पर एक primary key उपयोग करते हुए ताकि एक lock प्राप्त करना एक अकेला परमाणु statement हो। locks समाप्त होते हैं, और एक सक्रिय session एक heartbeat से अपना lock नवीनीकृत करता है।

```sql
CREATE TABLE edit_locks (
  item_type   text        NOT NULL,
  item_id     text        NOT NULL,
  owner_id    text        NOT NULL,
  owner_name  text        NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (item_type, item_id)
);
```

```typescript
// lock-manager.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface LockHolder {
  ownerId: string;
  ownerName: string;
  acquiredAt: Date;
  expiresAt: Date;
}

export class LockUnavailable extends Error {
  constructor(readonly itemType: string, readonly itemId: string, readonly holder: LockHolder) {
    super(`${itemType} ${itemId} is being edited by ${holder.ownerName} since ${holder.acquiredAt.toISOString()}`);
  }
}

export class LockLost extends Error {}

export class PessimisticLockManager {
  constructor(private readonly db: Db, private readonly ttlMs = 30 * 60_000) {}

  /** Acquires or renews an exclusive write lock. Idempotent for the same owner. */
  async acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void> {
    const expires = new Date(Date.now() + this.ttlMs);
    // Take the lock if it is free, expired, or already ours; otherwise leave it alone.
    const res = await this.db.query(
      `INSERT INTO edit_locks (item_type, item_id, owner_id, owner_name, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (item_type, item_id) DO UPDATE
          SET owner_id = EXCLUDED.owner_id, owner_name = EXCLUDED.owner_name,
              acquired_at = CASE WHEN edit_locks.owner_id = EXCLUDED.owner_id
                                 THEN edit_locks.acquired_at ELSE now() END,
              expires_at = EXCLUDED.expires_at
        WHERE edit_locks.owner_id = EXCLUDED.owner_id OR edit_locks.expires_at < now()`,
      [itemType, itemId, ownerId, ownerName, expires],
    );
    if (res.rowCount === 1) return;

    const holder = await this.holder(itemType, itemId);
    if (!holder) return this.acquire(itemType, itemId, ownerId, ownerName); // released in between; try again
    throw new LockUnavailable(itemType, itemId, holder);
  }

  /** Throws unless `ownerId` holds a live lock. Call inside the commit transaction. */
  async assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void> {
    const res = await this.db.query(
      `SELECT 1 FROM edit_locks
        WHERE item_type = $1 AND item_id = $2 AND owner_id = $3 AND expires_at > now()
        FOR UPDATE`,
      [itemType, itemId, ownerId],
    );
    if (res.rowCount !== 1) throw new LockLost(`lock on ${itemType} ${itemId} expired or was taken over`);
  }

  async release(itemType: string, itemId: string, ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND owner_id = $3", [
      itemType,
      itemId,
      ownerId,
    ]);
  }

  async releaseAll(ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE owner_id = $1", [ownerId]);
  }

  async holder(itemType: string, itemId: string): Promise<LockHolder | undefined> {
    const { rows } = await this.db.query<LockHolder>(
      `SELECT owner_id AS "ownerId", owner_name AS "ownerName", acquired_at AS "acquiredAt", expires_at AS "expiresAt"
         FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND expires_at > now()`,
      [itemType, itemId],
    );
    return rows[0];
  }
}
```

दावा सर्विस protocol का पालन करती है: पहले lock, फिर लोड; commit ट्रांज़ैक्शन के अंदर lock फिर से जाँचो; बाद में छोड़ो।

```typescript
// claim-editing-service.ts
import { LockUnavailable, PessimisticLockManager, Db } from "./lock-manager.js";

export interface Claim { id: string; status: "open" | "approved"; estimateCents: number; notes: string }
export interface User { id: string; name: string; sessionId: string }

export class ClaimEditingService {
  constructor(private readonly db: Db, private readonly locks: PessimisticLockManager) {}

  async openForEdit(claimId: string, user: User): Promise<{ claim: Claim; editable: boolean; lockedBy?: string }> {
    let editable = true;
    let lockedBy: string | undefined;
    try {
      await this.locks.acquire("claim", claimId, user.sessionId, user.name);
    } catch (err) {
      if (!(err instanceof LockUnavailable)) throw err;
      editable = false;
      lockedBy = err.holder.ownerName;
    }
    // Load after acquiring, so we never edit a copy that someone else is about to change.
    const { rows } = await this.db.query<Claim>(
      `SELECT id, status, estimate_cents AS "estimateCents", notes FROM claims WHERE id = $1`,
      [claimId],
    );
    if (!rows[0]) throw new Error(`claim ${claimId} not found`);
    return { claim: rows[0], editable, lockedBy };
  }

  /** Called every few minutes by the editing page while it stays open. */
  async heartbeat(claimId: string, user: User): Promise<void> {
    await this.locks.acquire("claim", claimId, user.sessionId, user.name);
  }

  async approve(claimId: string, estimateCents: number, notes: string, user: User): Promise<void> {
    await this.db.query("BEGIN");
    try {
      await this.locks.assertHeld("claim", claimId, user.sessionId);
      await this.db.query(
        "UPDATE claims SET status = 'approved', estimate_cents = $1, notes = $2, approved_by = $3 WHERE id = $4",
        [estimateCents, notes, user.id, claimId],
      );
      await this.db.query("COMMIT");
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
    await this.locks.release("claim", claimId, user.sessionId);
  }

  async cancel(claimId: string, user: User): Promise<void> {
    await this.locks.release("claim", claimId, user.sessionId);
  }
}
```

`releaseAll(sessionId)` को logout और session समाप्ति से जोड़ें ताकि चले जाने वाला उपयोगकर्ता अपने रखे सब कुछ मुक्त कर दे। timeout उन मामलों को कवर करता है जहाँ वह भी कभी नहीं चलता।

## कब उपयोग करें

- समवर्ती sessions के बीच टकराव बार-बार होते हैं, या एक विफल commit पर्याप्त काम फेंक देगा।
- बिज़नेस ट्रांज़ैक्शन लंबे और मानव-चालित हैं: केस संभालना, दस्तावेज़ संपादन, दावा समायोजन, schedule योजना।
- उपयोगकर्ताओं को यह जानने से लाभ होता है कि कौन किस पर काम कर रहा है, और “संपादित किया जा रहा है” संदेश स्वयं उपयोगी जानकारी है।
- रिकॉर्ड का किसी भी क्षण एक स्वाभाविक अकेला मालिक है, जैसे work-queue या check-out वर्कफ़्लो में।
- आपने पहले ही आशावादी locking आज़माया है और टकराव लोगों को चोट पहुँचा रहे हैं।

## कब उपयोग न करें

- टकराव दुर्लभ हैं। [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) सरल है, पुराने locks नहीं छोड़ सकता, और कभी किसी को नहीं रोकता।
- पूरा बदलाव एक छोटे डेटाबेस ट्रांज़ैक्शन में फ़िट होता है। इसके बजाय डेटाबेस पंक्ति locks (`SELECT ... FOR UPDATE`) या isolation उपयोग करें।
- डेटा गर्म और व्यापक रूप से साझा है, जैसे कई जगहों से संपादित एक प्रोडक्ट का स्टॉक स्तर। pessimistic locking सबको एक संपादक के पीछे क्रमबद्ध कर देगा।
- क्लाइंट अनाम, मशीन-चालित, या अविश्वसनीय हैं, इसलिए आप locks छोड़ने या रोके जाने को सहन करने के लिए उन पर निर्भर नहीं रह सकते।
- आपको इन्फ़्रास्ट्रक्चर में प्रक्रियाओं या nodes के बीच पारस्परिक बहिष्करण चाहिए, उपयोगकर्ताओं के बिज़नेस ट्रांज़ैक्शन के बीच नहीं। वह एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) समस्या है, अलग विफलता मोड के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई काम होने से पहले टकराव रिपोर्ट होते हैं। | समवर्तिता घटाता है: एक संपादक बाकी सबको रोकता है। |
| कोई खोया काम नहीं और कोई merge स्क्रीन नहीं। | छोड़े गए sessions timeout होने तक locks रखते हैं। |
| स्पष्ट, मानव-पठनीय “कौन संपादित कर रहा है” जानकारी। | एक lock टेबल, timeouts, heartbeats, और एक admin override चाहिए। |
| लंबे, जटिल संपादनों के लिए अच्छा काम करता है। | locks को commit पर जाँचना होगा, वरना एक समाप्त lock दो लेखकों को अंदर आने देता है। |
| मालिक-आधारित वर्कफ़्लो में उपयोगकर्ताओं के लिए पूर्वानुमेय। | deadlock संभव है अगर sessions कई आइटम अलग क्रमों में lock करें। |

केंद्रीय तनाव सुरक्षा बनाम जीवंतता है। एक pessimistic lock गारंटी देता है कि कोई एक परस्पर विरोधी संपादन पर प्रयास बर्बाद नहीं करता, और वह यह लोगों को प्रतीक्षा कराकर करता है, कभी-कभी एक सहकर्मी के लिए जो दावा खुला छोड़कर घर चला गया। हर कार्यान्वयन विवरण (timeouts, heartbeats, पर्यवेक्षकों के लिए “lock तोड़ो” बटन) इस बारे में एक बातचीत है कि सुरक्षा को कितनी देर तक प्रगति रोकने की अनुमति है। इसे वहाँ उपयोग करें जहाँ खोया काम बड़ी लागत है, और locks को उतना संकीर्ण और अल्पकालिक रखें जितना वर्कफ़्लो अनुमति दे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लोड करने से पहले lock करें।** अगर आप लोड करते हैं और फिर lock करते हैं, तो आप ऐसा डेटा संपादित कर रहे हो सकते हैं जो दोनों क़दमों के बीच बदल गया। Fowler इस बिंदु पर दृढ़ हैं।
- **हमेशा एक timeout सेट करें।** बिना समाप्ति का एक lock एक सपोर्ट कॉल का टिकट है। इसे संपादन पेज से एक heartbeat के साथ जोड़ें और lock को एक [लीज़](../लीज़/) मानें।
- **commit पर सत्यापित करें।** क्योंकि locks समाप्त हो सकते हैं, commit ट्रांज़ैक्शन को जाँचना होगा कि session अभी भी lock रखता है, जैसा `assertHeld` करता है। साथ में एक [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) वर्ज़न जाँच जोड़ना रक्षा की एक सस्ती दूसरी पंक्ति है।
- **प्रतीक्षा के बजाय तेज़ी से विफल हों।** ऑफ़लाइन lock अनुरोध तुरंत अस्वीकार होने चाहिए, कतार में नहीं। एक घंटे के lock पर प्रतीक्षा करता उपयोगकर्ता एक स्पष्ट संदेश से बुरा है।
- **एक निश्चित क्रम में lock करें।** अगर एक बिज़नेस ट्रांज़ैक्शन को कई locks चाहिए, तो [deadlock](https://en.wikipedia.org/wiki/Deadlock_(computer_science)) से बचने के लिए उन्हें एक मानक क्रम (टाइप से, फिर ID से) में प्राप्त करें, या पूरे समूह को एक [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/) से lock करें।
- **locks वहाँ संग्रहीत करें जहाँ डेटा रहता है।** उसी डेटाबेस में एक lock टेबल आपको डेटा बदलाव वाले उसी ट्रांज़ैक्शन में lock प्राप्त और जाँचने देती है। एक बाहरी संग्रहण (Redis, ZooKeeper) समय की वे समस्याएँ लाता है जिन्हें हल करने के लिए [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) मौजूद है।
- **एक override दें।** पर्यवेक्षकों को एक ऑडिट ट्रेल के साथ एक lock तोड़ने का तरीका चाहिए।
- **इसे स्वचालित बनाएँ।** डेवलपर locks प्राप्त करना भूल जाते हैं; फ़्रेमवर्क या एप्लिकेशन सर्विस परत में एक [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/) वह संभावना हटाता है।

## ज्ञात उपयोग

- WordPress जैसे सामग्री प्रबंधन सिस्टम आपको चेतावनी देते हैं जब कोई दूसरा उपयोगकर्ता पहले से एक पोस्ट संपादित कर रहा हो और take-over विकल्प देते हैं, एक post lock द्वारा समर्थित जो तब तक समाप्त होता है जब तक संपादक heartbeats भेजता न रहे।
- अनन्य checkouts वाले वर्ज़न नियंत्रण सिस्टम, जैसे Perforce का exclusive file type और Subversion का `svn lock`, पैटर्न को फ़ाइलों पर लागू करते हैं।
- Microsoft SharePoint दस्तावेज़ check-out दूसरों को एक दस्तावेज़ संपादित करने से रोकता है जब तक वह check in न हो।
- कई केस-प्रबंधन और दावा सिस्टम एक केस को उस handler के लिए lock करते हैं जिसने उसे संपादन के लिए खोला।

## संबंधित पैटर्न

- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): टकराव रोकने के बजाय commit पर पहचानता है; सामान्य पहला चुनाव।
- [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/): संबंधित ऑब्जेक्ट के एक समूह को एक lock से lock करता है, कई locks और lock-क्रम समस्याओं से बचते हुए।
- [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/): फ़्रेमवर्क से ऑफ़लाइन locks प्राप्त और छुड़वाता है ताकि एप्लिकेशन कोड भूल न सके।
- [लीज़](../लीज़/): समय-सीमित अनुदान जो छोड़े गए locks को हमेशा जीने से रोकता है।
- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): प्रक्रियाओं के बीच पारस्परिक बहिष्करण, अलग गारंटियों वाला एक निम्न-स्तरीय रिश्तेदार।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): PoEAA के पठन/लेखन ऑफ़लाइन lock का इन-मेमोरी अनुरूप।
- [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/): जहाँ locks की मालिक session पहचान आमतौर पर रहती है।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): लेखन की रक्षा करता है जब locks डेटा संग्रहीत करने वाले डेटाबेस के बाहर रहते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 5, “Concurrency”, और अध्याय 16, “Offline Concurrency Patterns”, जहाँ David Rice Pessimistic Offline Lock का वर्णन करते हैं। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Pessimistic Offline Lock”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html>
- Jim Gray और Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1993। locking, lock modes, और deadlock का मानक विवेचन।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 8 leases, lock समाप्ति, और fencing कवर करता है।
- Martin Kleppmann, “How to do distributed locking”, 2016। <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- PostgreSQL दस्तावेज़ीकरण, “Explicit Locking”, row-level और advisory locks सहित। <https://www.postgresql.org/docs/current/explicit-locking.html>
- Ruby on Rails API, “ActiveRecord::Locking::Pessimistic”, pessimistic locking के डेटाबेस-ट्रांज़ैक्शन रूप के लिए। <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Pessimistic.html>
- Wikipedia, “Record locking”। <https://en.wikipedia.org/wiki/Record_locking>
- Wikipedia, “Lock (computer science)”। <https://en.wikipedia.org/wiki/Lock_(computer_science)>

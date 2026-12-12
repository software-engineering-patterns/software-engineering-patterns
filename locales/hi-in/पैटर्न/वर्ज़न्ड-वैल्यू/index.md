---
title: वर्ज़न्ड वैल्यू
slug: वर्ज़न्ड-वैल्यू
category: distributed-systems
kind: pattern
summary: एक key के हर अपडेट को एक वर्ज़न संख्या से टैग किए एक नए मान के रूप में संग्रहीत करें, ताकि पाठक सुसंगत पिछली स्थितियाँ देख सकें और लेखक विरोधी अपडेट का पता लगा सकें।
aliases:
  - वर्ज़न्ड वैल्यू
  - संस्करणित मान
  - Versioned Value
  - Multiversion storage
  - MVCC value
tags:
  - distributed-systems
  - storage
  - concurrency
  - consistency
related:
  - वर्ज़न-वेक्टर
  - लैम्पोर्ट-क्लॉक
  - हाइब्रिड-लॉजिकल-क्लॉक
  - फ़ॉलोअर-रीड
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - लो-वॉटर-मार्क
  - टेम्पोरल-टेबल
  - इवेंट-सोर्सिंग
---
# वर्ज़न्ड वैल्यू

## सारांश

एक versioned value पिछले मान को ओवरराइट करने के बजाय, एक key के हर अपडेट को एक एकदिश बढ़ते वर्ज़न से टैग की एक अलग प्रविष्टि के रूप में रखता है। पाठक “नवीनतम मान” या “वर्ज़न N के समय का मान” माँगते हैं, और लेखक एक अपडेट को उनके द्वारा अंतिम देखे वर्ज़न पर सशर्त बना सकते हैं। यह [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) (MVCC), सुसंगत snapshots, और कई वितरित भंडारों में watch APIs की भंडारण नींव है।

## अन्य नाम

बहु-संस्करण भंडारण (multiversion storage), MVCC मान। etcd वर्ज़न को revisions कहता है; Bigtable और Spanner timestamps को वर्ज़न के रूप में उपयोग करते हैं।

## उद्देश्य

एक भंडारण node को अतीत में एक सुसंगत बिंदु पर reads का उत्तर देने दें, clients को विरोधी writes का पता लगाने दें, और replicas और पर्यवेक्षकों को बदलावों के क्रम के बारे में तर्क करने दें, हर key के कई वर्ज़न रखकर, हर एक को क्रमबद्ध करने वाले वर्ज़न से टैग करके।

## समस्या

एक इन्वेंटरी सर्विस स्टॉक स्तरों को एक प्रतिकृत key-value भंडार में संग्रहीत करती है, प्रति गोदाम और SKU एक key। एक रात्रि रिपोर्ट 40,000 keys के पार स्टॉक का योग करती है, जिसमें कई मिनट लगते हैं। जब यह चलती है, ऑर्डर स्टॉक आरक्षित करते रहते हैं और shipments गोदामों के बीच items हिलाते रहते हैं।

ओवरराइट-इन-प्लेस भंडारण के साथ, रिपोर्ट एक स्थानांतरण से पहले गोदाम A और उसके बाद गोदाम B पढ़ती है, इसलिए SKU-42 की दस इकाइयाँ दो बार गिनी जाती हैं। अगली रात, उलटा होता है और दस इकाइयाँ ग़ायब हो जाती हैं। वित्त संख्याओं का मिलान नहीं कर सकता क्योंकि रिपोर्ट ने भंडार को कभी किसी ऐसी स्थिति में नहीं देखा जो वास्तव में मौजूद थी।

उसी समय, दो ऑपरेटर अलग screens से एक ही स्टॉक गिनती सुधारते हैं। दोनों 120 पढ़ते हैं, एक क्षति के लिए 5 घटाता है, दूसरा एक मिले pallet के लिए 30 जोड़ता है। दूसरा write पहले को ओवरराइट करता है, और भंडार 145 के बजाय 150 पर समाप्त होता है। डेटा में कुछ नहीं कहता कि एक write खोया।

दोनों समस्याएँ एक ही कारण से आती हैं: भंडार नए मान लिखते ही पुराने मान भूल जाता है, और कोई ऐसा क्रम रिकॉर्ड नहीं करता जिसका clients उल्लेख कर सकें।

## संदर्भ और प्रभावी कारक

- **लंबे reads को एक स्थिर दृश्य चाहिए।** रिपोर्टें, backups, और बहु-key reads को writes जारी रहते हुए एक सुसंगत स्थिति देखनी होगी।
- **पाठकों को लेखकों को नहीं रोकना चाहिए।** एक live इन्वेंटरी के लिए 40,000 keys को मिनटों तक lock करना विकल्प नहीं।
- **समवर्ती लेखकों को विवाद पहचान चाहिए।** एक लेखक को कहने में सक्षम होना चाहिए “इसे केवल तभी लागू करो जब मेरे पढ़ने के बाद किसी ने key नहीं बदली”।
- **replicas और पर्यवेक्षकों को क्रम चाहिए।** followers, caches, और बदलाव subscribers को जानना है कि कौन सा अपडेट नया है और उन्होंने क्या छोड़ा।
- **भंडारण सीमित है।** हर वर्ज़न हमेशा रखना असीमित बढ़ता है, इसलिए पुराने वर्ज़न को उन पाठकों को तोड़े बिना garbage collect करना होगा जिन्हें अभी भी उनकी ज़रूरत है।
- **वर्ज़न keys के पार तुलनीय होने चाहिए।** एक snapshot कई keys में फैला है, इसलिए वर्ज़न को एक भंडार-व्यापी क्रम होना चाहिए, प्रति-key counter नहीं।

## समाधान

भंडारण key को `key` से जोड़ी `(key, version)` में बदलें। हर write एक भंडार-व्यापी counter से अगले वर्ज़न के साथ एक नई प्रविष्टि बनाता है (एकल-leader सिस्टम में, अक्सर log index; बहु-node सिस्टम में, एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) timestamp या एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/))। पुरानी प्रविष्टियाँ तब तक रहती हैं जब तक garbage collection उन्हें न हटाए।

प्रतिभागी हैं:

- **वर्ज़न सोर्स**: बढ़ते वर्ज़न देता है। एक अकेला leader एक counter या अपना log index उपयोग कर सकता है। वितरित सिस्टम घड़ी-आधारित timestamps उपयोग करते हैं ताकि nodes समन्वय के बिना वर्ज़न सौंप सकें।
- **संस्करणित भंडार**: key से और फिर वर्ज़न से क्रमित प्रविष्टियाँ रखता है, ताकि “V पर या नीचे key K का नवीनतम वर्ज़न” एक क्रमबद्ध structure (एक skip list, B-tree, या log-structured merge tree) में एक तेज़ lookup हो।
- **पाठक**: नवीनतम वर्ज़न पढ़ता है, या एक snapshot वर्ज़न V पर पढ़ता है, हर key को वैसा देखते हुए जैसी वह V पर थी।
- **सशर्त लेखक**: एक अपेक्षित वर्ज़न के साथ लिखता है और key का एक नया वर्ज़न होने पर विफल होता है, जो compare-and-set है।
- **Compactor**: उस सबसे पुराने snapshot से पुराने वर्ज़न हटाता है जिसकी अभी भी किसी को ज़रूरत है, एक [लो-वॉटर मार्क](../लो-वॉटर-मार्क/)।

एक delete भी एक write है: यह एक tombstone वर्ज़न संग्रहीत करता है, इसलिए delete से पहले लिया एक snapshot अभी भी पुराना मान देखता है।

## संरचना

```mermaid
flowchart LR
    W[Writer] -->|put stock:A:SKU-42 = 110| VS[Version source]
    VS -->|version 205| S[(Versioned store)]
    subgraph S2[Entries for stock:A:SKU-42]
        V1["v101 = 120"]
        V2["v205 = 110"]
        V3["v318 = 140"]
    end
    S --- S2
    R1[Report at snapshot 300] -->|latest at or below 300| V2
    R2[Current read] -->|latest| V3
    C[Compactor] -.->|drop below low-water mark| V1
```

`stock:A:SKU-42` पर हर write एक प्रविष्टि जोड़ता है। snapshot 300 पर शुरू हुई एक रिपोर्ट हर read के लिए वर्ज़न 205 देखती है, वर्ज़न 318 लिखे जाने के बाद भी। एक वर्तमान read 318 देखता है। compactor वर्ज़न 101 को तब हटाता है जब कोई सक्रिय snapshot 205 से पुराना न हो, क्योंकि तब वर्ज़न 205 हर उस read का उत्तर देता है जिसका 101 देता था।

## उदाहरण

नीचे का भंडार प्रति key वर्ज़न क्रमबद्ध क्रम में रखता है, snapshot reads, compare-and-set, tombstones, और एक low-water mark से नीचे compaction का समर्थन करता है।

```typescript
type Version = number;

interface Entry<V> {
  version: Version;
  value: V | undefined; // undefined marks a delete (tombstone)
}

export class VersionConflictError extends Error {
  constructor(public readonly key: string, public readonly expected: Version, public readonly actual: Version) {
    super(`${key}: expected version ${expected}, found ${actual}`);
    this.name = "VersionConflictError";
  }
}

export class VersionedStore<V> {
  private readonly data = new Map<string, Entry<V>[]>(); // each list sorted by version
  private currentVersion: Version = 0;

  get latestVersion(): Version {
    return this.currentVersion;
  }

  put(key: string, value: V | undefined, expectedVersion?: Version): Version {
    const versions = this.data.get(key) ?? [];
    const latest = versions.at(-1)?.version ?? 0;
    if (expectedVersion !== undefined && expectedVersion !== latest) {
      throw new VersionConflictError(key, expectedVersion, latest);
    }
    const version = ++this.currentVersion;
    versions.push({ version, value });
    this.data.set(key, versions);
    return version;
  }

  delete(key: string, expectedVersion?: Version): Version {
    return this.put(key, undefined, expectedVersion);
  }

  get(key: string, atVersion: Version = this.currentVersion): { value: V; version: Version } | undefined {
    const versions = this.data.get(key);
    if (!versions) return undefined;
    // Binary search for the last entry with version <= atVersion.
    let lo = 0;
    let hi = versions.length - 1;
    let found: Entry<V> | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const entry = versions[mid]!;
      if (entry.version <= atVersion) {
        found = entry;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found && found.value !== undefined ? { value: found.value, version: found.version } : undefined;
  }

  *scan(prefix: string, atVersion: Version): Generator<[string, V]> {
    const keys = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    for (const key of keys) {
      const hit = this.get(key, atVersion);
      if (hit) yield [key, hit.value];
    }
  }

  // Keep, for each key, the newest version at or below the low-water mark and everything newer.
  compact(lowWaterMark: Version): number {
    let removed = 0;
    for (const [key, versions] of this.data) {
      const keepFrom = versions.findLastIndex((e) => e.version <= lowWaterMark);
      if (keepFrom > 0) {
        versions.splice(0, keepFrom);
        removed += keepFrom;
      }
      const first = versions[0];
      if (versions.length === 1 && first && first.value === undefined && first.version <= lowWaterMark) {
        this.data.delete(key);
        removed++;
      }
    }
    return removed;
  }
}
```

इन्वेंटरी सर्विस रिपोर्ट के लिए snapshots और ऑपरेटर सुधारों के लिए compare-and-set उपयोग करती है।

```typescript
const stock = new VersionedStore<number>();
stock.put("stock:A:SKU-42", 120);
stock.put("stock:B:SKU-42", 40);

// The report pins a snapshot before it starts.
const snapshot = stock.latestVersion;

// A transfer of 10 units happens while the report runs.
stock.put("stock:A:SKU-42", 110);
stock.put("stock:B:SKU-42", 50);

let total = 0;
for (const [, units] of stock.scan("stock:", snapshot)) total += units;
console.log(`total at snapshot ${snapshot}: ${total}`); // 160, never 150 or 170

// Two operators read the same version and both try to correct it.
const seen = stock.get("stock:A:SKU-42")!;
stock.put("stock:A:SKU-42", seen.value - 5, seen.version); // succeeds
try {
  stock.put("stock:A:SKU-42", seen.value + 30, seen.version); // stale version
} catch (error) {
  if (error instanceof VersionConflictError) {
    const fresh = stock.get("stock:A:SKU-42")!;
    stock.put("stock:A:SKU-42", fresh.value + 30, fresh.version); // reapply on the fresh value
  }
}
console.log(stock.get("stock:A:SKU-42")?.value); // 135

// Once the report finishes, old versions can go.
stock.compact(stock.latestVersion);
```

रिपोर्ट दोनों गोदामों को एक ही वर्ज़न के समय देखती है, इसलिए स्थानांतरण या तो पूरी तरह उससे पहले या पूरी तरह उसके बाद है। दूसरे ऑपरेटर का write पहले को चुपचाप मिटाने के बजाय ज़ोर से विफल होता है, और पुनःप्रयास बदलाव को वर्तमान मान पर लागू करता है। compaction हर key का नवीनतम वर्ज़न रखता है और बाक़ी गिराता है।

## कब उपयोग करें

- clients को writes जारी रहते हुए, lock किए बिना, सुसंगत बहु-key reads (रिपोर्टें, backups, exports) चाहिए।
- समवर्ती लेखकों को एक-दूसरे को ओवरराइट करने के बजाय compare-and-set से विवादों का पता लगाना होगा।
- followers या caches को कहना है “मेरे पास वर्ज़न N तक सब कुछ है”, और clients को एक वर्ज़न पर या बाद में पढ़ना है, जैसे [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/) में।
- clients बदलावों के लिए keys पर नज़र रखते हैं और उन्हें अपडेट छोड़े बिना अपने अंतिम देखे वर्ज़न से फिर शुरू करना होगा।
- आप एक भंडारण इंजन में snapshot isolation या MVCC ट्रांज़ैक्शन लागू करते हैं।

## कब उपयोग न करें

- डेटा एक बहुत ऊँची दर पर अपडेट होने वाला एक अकेला counter या flag है, और कोई पुराने मान नहीं पढ़ता। तब वर्ज़न इतिहास बिना लाभ के memory और compaction काम ख़र्च करता है।
- replicas स्वतंत्र रूप से writes स्वीकार करती हैं और आपको उन्हें क्रमबद्ध करने के बजाय समवर्ती अपडेट का पता लगाना है। एक अकेली वर्ज़न संख्या “ये दोनों समवर्ती रूप से हुए” व्यक्त नहीं कर सकती; एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) उपयोग करें।
- बिज़नेस को वैध-समय श्रेणियों के साथ, कब क्या सत्य था का एक पूछताछ योग्य इतिहास चाहिए। वह application स्तर पर एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) या bitemporal model है, भंडारण-स्तर वर्ज़न नहीं जिन्हें compaction हटा देगा।
- आपको सत्य के सोर्स के रूप में बदलावों का पूरा इतिहास चाहिए। वह [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) है, जो क्रमिक मानों के बजाय इवेंट संग्रहीत करता है।
- एक मौजूदा relational डेटाबेस में optimistic locking के लिए एक row-स्तर वर्ज़न column पर्याप्त है। वह [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) है, जो कई मानों के बजाय एक मान और एक वर्ज़न रखता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पाठक कभी लेखकों को नहीं रोकते, और लेखक कभी पाठकों को नहीं रोकते | compaction के पुराने वर्ज़न हटाने तक भंडारण बढ़ता है |
| कई keys के पार सुसंगत snapshots | compaction को सबसे पुराने सक्रिय snapshot का सम्मान करना होगा, जिसके लिए ट्रैकिंग चाहिए |
| compare-and-set खोए अपडेट का पता लगाता है | लंबे चलने वाले पाठक पुराने वर्ज़न पकड़े रखते हैं और भंडारण फुलाते हैं |
| वर्ज़न replicas, caches, और पर्यवेक्षकों को एक साझा क्रम देते हैं | एक भंडार-व्यापी वर्ज़न सोर्स एक समन्वय बिंदु बन सकता है |
| watch APIs और change streams का स्वाभाविक आधार | reads को वर्ज़न खोजने होंगे, जो एक सादे lookup से अधिक ख़र्च करता है |

केंद्रीय तनाव इतिहास बनाम स्थान है। आप जितने अधिक वर्ज़न रखते हैं, snapshots उतने लंबे जी सकते हैं, पर्यवेक्षक उतने पीछे से फिर शुरू कर सकते हैं, और आप उतने अधिक विवादों का पता लगा सकते हैं, लेकिन आप उतने अधिक भंडारण और compaction काम का भुगतान करते हैं। एक retention नीति स्पष्ट रूप से सेट करें, जैसे “पिछले एक घंटे के वर्ज़न रखो” या “सबसे पुराने खुले snapshot से ऊपर सब कुछ रखो”, और लंबे पाठकों को या तो उसके भीतर समाप्त करवाएँ या जब उनका snapshot compact हो चुका हो तब स्पष्ट रूप से विफल करवाएँ। उदाहरण के लिए, etcd एक त्रुटि लौटाता है जब एक client एक compact हो चुका revision माँगता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Versioned Value बनाम Version Vector।** एक versioned value प्रति write एक पूर्ण रूप से क्रमित वर्ज़न उपयोग करता है। एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) leaderless या multi-leader सिस्टम में समवर्ती writes का पता लगाने के लिए प्रति replica एक counter रखता है। versioned values तब उपयोग करें जब एक leader या एक घड़ी एक total order देती हो।
- **Versioned Value बनाम Optimistic Offline Lock।** एक [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) एक अकेले वर्तमान मान के साथ एक वर्ज़न संग्रहीत करता है, केवल विवादों का पता लगाने के लिए। versioned values पुराने मान भी रखते हैं, जो snapshot reads सक्षम करता है।
- **वर्ज़न सोर्स चुनना।** एक एकल-leader सिस्टम में, [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) index एक स्वाभाविक वर्ज़न है क्योंकि यह पहले से एक total order है। एक multi-leader या बहु-क्षेत्र सिस्टम में, [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) timestamps उपयोग करें; Spanner एक [क्लॉक-बाउंड वेट](../क्लॉक-बाउंड-वेट/) के साथ TrueTime timestamps उपयोग करता है।
- **Key encoding।** भंडारण इंजन अक्सर `(key, version)` को वर्ज़न उलटे (उदाहरण के लिए, max माइनस वर्ज़न) के साथ एक binary key के रूप में encode करते हैं, ताकि नवीनतम वर्ज़न पहले क्रमबद्ध हो और एक seek उसे तुरंत पाए।
- **Tombstones।** deletes को वर्ज़न होना चाहिए, वरना delete से पहले के snapshot reads ग़लती से कुछ नहीं देखेंगे। tombstones को केवल तब गिराएँ जब वे low-water mark से नीचे गिरें।
- **Watches।** versioned values के साथ, एक watch है “वर्ज़न N के बाद इन keys का हर बदलाव मुझे दो”। [स्टेट वॉच](../स्टेट-वॉच/) देखें।
- **टेस्टिंग।** property-आधारित टेस्ट अच्छी तरह काम करते हैं: puts और deletes के यादृच्छिक अनुक्रम बनाएँ, यादृच्छिक बिंदुओं पर snapshots लें, और जाँचें कि हर snapshot read उस model से मेल खाता है जो उस वर्ज़न तक ऑपरेशन फिर से चलाता है।

## ज्ञात उपयोग

- ईटीसीडी एक भंडार-व्यापी revision के साथ एक बहु-संस्करण key space रखता है; clients एक revision पर पढ़ सकते हैं, एक revision से watch कर सकते हैं, और पुराने revisions compact कर सकते हैं।
- पोस्टग्रेएसक्यूएल कई row वर्ज़न रखकर MVCC लागू करता है, `VACUUM` उन्हें हटाता है जिन्हें कोई ट्रांज़ैक्शन नहीं देख सकता।
- गूगल Bigtable प्रति cell कई timestamped वर्ज़न संग्रहीत करता है और गिनती या आयु से garbage collect करता है।
- गूगल स्पैनर और कॉकरोचडीबी मानों को timestamps के साथ संग्रहीत करते हैं और एक timestamp पर snapshot reads परोसते हैं।
- अपाचे ज़ूकीपर सशर्त अपडेट के लिए प्रति znode एक वर्ज़न संख्या रखता है, हालाँकि पुराने मान नहीं।

## संबंधित पैटर्न

- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): replicas के पार समवर्ती अपडेट का पता लगाता है, जहाँ एक अकेला वर्ज़न नहीं कर सकता।
- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) और [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): बहु-node सिस्टम में वर्ज़न के सोर्स।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): एक client के अंतिम देखे वर्ज़न पर या बाद में reads परोसने के लिए वर्ज़न उपयोग करता है।
- [लो-वॉटर मार्क](../लो-वॉटर-मार्क/): तय करता है कि compaction कौन से पुराने वर्ज़न हटा सकता है।
- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): केवल विवाद पहचान के लिए एक वर्ज़न उपयोग करता है।
- [टेम्पोरल टेबल](../टेम्पोरल-टेबल/): समय श्रेणियों के साथ application-स्तर इतिहास।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): बदलावों को स्वयं सत्य के रिकॉर्ड के रूप में रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Versioned Value”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/versioned-value.html>
- Philip A. Bernstein और Nathan Goodman, “Multiversion Concurrency Control: Theory and Algorithms”, *ACM Transactions on Database Systems*, 1983।
- Fay Chang और अन्य, “Bigtable: A Distributed Storage System for Structured Data”, OSDI, 2006। <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett और अन्य, “Spanner: Google's Globally-Distributed Database”, OSDI, 2012। <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 7, “Transactions”। <https://dataintensive.net/>
- etcd दस्तावेज़ीकरण, “Data model”। <https://etcd.io/docs/v3.5/learning/data_model/>
- PostgreSQL दस्तावेज़ीकरण, “Concurrency Control: Introduction”। <https://www.postgresql.org/docs/current/mvcc-intro.html>
- Wikipedia, “Multiversion concurrency control”। <https://en.wikipedia.org/wiki/Multiversion_concurrency_control>

---
title: चैनल पर्जर
slug: चैनल-पर्जर
category: enterprise-integration
kind: pattern
summary: एक चैनल से अवांछित या बचे हुए संदेश जानबूझकर हटाएँ, ताकि टेस्ट साफ़ शुरू हों और एक restart हुआ सिस्टम बासी काम संसाधित न करे।
aliases:
  - चैनल पर्जर
  - चैनल शोधक
  - Channel Purger
  - Queue Purger
tags:
  - messaging
  - system-management
  - testing
  - operations
related:
  - मैसेज-एक्सपायरेशन
  - डेड-लेटर-चैनल
  - अमान्य-मैसेज-चैनल
  - मैसेज-फ़िल्टर
  - कंट्रोल-बस
  - टेस्ट-मैसेज
  - मैसेज-स्टोर
  - पॉइंट-टू-पॉइंट-चैनल
---
# चैनल पर्जर

## सारांश

एक channel purger एक छोटा उपकरण या घटक है जो एक चैनल से संदेश हटाता है, या तो सभी या किसी नियम से मेल खाने वाले। आप इसका उपयोग टेस्ट को एक ज्ञात आरंभिक स्टेट देने, एक रुकावट के बाद बासी काम साफ़ करने, या ऐसे संदेश हटाने के लिए करते हैं जो कभी भेजे ही नहीं जाने चाहिए थे। यह इसलिए मौजूद है क्योंकि स्थायी चैनल संदेश रखने में बहुत अच्छे हैं, उनमें वे भी शामिल हैं जो अब आप नहीं चाहते।

## अन्य नाम

queue शोधक (Queue Purger)। अधिकांश brokers मूल ऑपरेशन को “purge queue” के रूप में उजागर करते हैं।

## उद्देश्य

एक चैनल पर बचे संदेशों को एक टेस्ट या एक चलते सिस्टम को परेशान करने से रोकें, किसी उपभोक्ता को उन पर ठोकर खाने देने के बजाय उन्हें जानबूझकर और दृश्यमान रूप से हटाकर।

## समस्या

Hohpe और Woolf ने यह पैटर्न कठिन तरीक़े से पाया। एक सरल request-reply उदाहरण बनाते समय, उनके अनुरोधकर्ता को बार-बार एक ऐसा reply मिलता रहा जो उसके अभी भेजे request से मेल नहीं खाता था। एक पिछला run replier के उत्तर देने के बाद crash हो गया था, इसलिए पुराना reply अभी भी स्थायी reply queue पर बैठा था। हर नए run ने पिछले run का बचा हुआ उठाया, और “ताज़ा” reply फिर अगले run के लिए छोड़ दिया गया। [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) के साथ, broker ठीक वही कर रहा था जिसका उसने वादा किया था।

बड़े पैमाने पर भी यही होता है। एक गोदाम सिस्टम की कल्पना करें जो एक `inventory.reservations` queue के ज़रिए स्टॉक आरक्षित करता है। एक डेटाबेस migration के दौरान आरक्षण सर्विस छह घंटे बंद है। इस बीच, वेब स्टोर requests queue करता रहता है, और उसका अपना timeout लॉजिक 30 सेकंड बाद हर एक पर हार मानता है और ग्राहक को बताता है कि आइटम अनुपलब्ध है। जब आरक्षण सर्विस वापस आती है, तो उसे 40,000 requests प्रतीक्षा करते मिलते हैं। अगर वह उन्हें संसाधित करती है, तो वह उन ऑर्डर के लिए स्टॉक आरक्षित करती है जिनके बारे में ग्राहक को पहले ही बताया गया था कि वे विफल हुए, और गोदाम कुछ ship नहीं करता जबकि inventory दिनों तक काल्पनिक रोकें दिखाता है।

या एक integration टेस्ट suite की कल्पना करें जो एक साझा broker के विरुद्ध चलता है। एक टेस्ट आधे रास्ते विफल होता है और `payments.requests` पर तीन संदेश छोड़ता है। अगला टेस्ट उनमें से एक पढ़ता है, ग़लत राशि पर assert करता है, और एक भ्रामक त्रुटि के साथ विफल होता है। suite को फिर से चलाना हर बार अलग तरह से विफल होता है।

हर मामले में, चैनल ऐसे संदेश रखता है जो रूप में मान्य हैं लेकिन समय में ग़लत। कोई उपभोक्ता उन्हें देखकर यह नहीं बता सकता, जब तक किसी ने पहले से तय न किया हो।

## संदर्भ और प्रभावी कारक

- **टिकाऊपन दोनों तरफ़ काटता है।** स्थायी चैनल crashes से बचते हैं, जो वास्तविक काम को सुरक्षित रखता है और कचरे को भी उतनी ही वफ़ादारी से जीवित रखता है।
- **टेस्ट को अलगाव चाहिए।** एक टेस्ट जो पिछले टेस्ट द्वारा छोड़ी स्टेट पर निर्भर है वह बनावट से अस्थिर है।
- **संदेश हटाना अपरिवर्तनीय है।** production में ग़लत चैनल purge करना वास्तविक काम खोता है, संभवतः पैसा।
- **चयनात्मक purge महँगा है।** अधिकांश brokers सब कुछ जल्दी गिरा सकते हैं, लेकिन केवल कुछ संदेश हटाने का मतलब हर एक को पढ़ना है।
- **समय-आधारित वैधता अक्सर प्रति संदेश बेहतर संभाली जाती है।** अगर हर संदेश एक समाप्ति ढोता है, तो broker बासी वाले स्वयं फेंक सकता है।
- **संचालकों को नियंत्रण चाहिए।** purge करना एक परिचालन कार्य है जिसे अधिकृत, log, और अधिमानतः अभ्यास किया जाना चाहिए।

## समाधान

एक purger प्रदान करें: एक घटक जो एक चैनल से जुड़ता है, संदेश हटाता है, और रिपोर्ट करता है कि उसने क्या हटाया। यह तीन आम रूपों में आता है:

- **पूर्ण purge।** सब कुछ हटाएँ। आमतौर पर एक अकेला broker ऑपरेशन। टेस्ट setup और teardown के लिए उपयोग होता है, और एक चैनल का backlog गिराने के लिए जब आप निश्चित हों कि उसमें से कुछ भी वांछित नहीं।
- **चयनात्मक purge।** हर संदेश पढ़ें, एक नियम से मेल खाने वालों को हटाएँ (एक cutoff से पुराने, एक सेवानिवृत्त प्रेषक से, टेस्ट ट्रैफ़िक के रूप में चिह्नित), और बाक़ी छोड़ें। धीमा, और अधिकांश brokers पर इसका मतलब है संदेशों को निकालना और रखने वालों को वापस डालना।
- **Startup purge।** एक घटक शुरू होने पर अपना reply या निजी चैनल साफ़ करता है, क्योंकि वहाँ जो कुछ भी है वह एक पिछले अवतार का है जो अब मौजूद नहीं।

कुछ भी हटाने से पहले जो मायने रख सकता है, एक सावधान purger उसे संग्रहीत करता है, उदाहरण के लिए एक [मैसेज स्टोर](../मैसेज-स्टोर/) में, ताकि निर्णय की समीक्षा की जा सके। production purges को प्राधिकरण और एक ऑडिट log के साथ [कंट्रोल बस](../कंट्रोल-बस/) या एक समकक्ष परिचालन उपकरण से चलना चाहिए।

कई पड़ोसी पैटर्न भी संदेशों को ग़ायब करते हैं, और जानबूझकर चुनना फ़ायदेमंद है:

- [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) हर संदेश में एक समय सीमा जोड़ता है; broker उसे स्वचालित रूप से फेंकता है। इसे प्राथमिकता दें जब बासीपन भेजने के समय पूर्वानुमेय हो।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/) और [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) अपहुँचाने योग्य या अपठनीय संदेशों को निरीक्षण के लिए एक तरफ़ ले जाते हैं। वे उन्हें हटाते नहीं।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) प्रवाह का एक स्थायी हिस्सा है जो वे संदेश गिराता है जो एक उपभोक्ता नहीं चाहता। एक purger पहले से एक चैनल पर बैठे संदेशों पर एक बार का या कभी-कभार का हस्तक्षेप है।

## संरचना

```mermaid
flowchart LR
    Op[Operator or test fixture] -->|purge command| Purger[Channel purger]
    Purger -->|receive| Q[(inventory.reservations)]
    Purger -->|stale: archive| Store[(Message store)]
    Purger -->|fresh: republish| Q
    Purger -->|report counts| Bus[Control bus and audit log]
    Q --> Svc[Reservation service]
```

संचालक, या एक टेस्ट fixture, purger को ट्रिगर करता है। एक पूर्ण purge के लिए, purger एक broker command जारी करता है। एक चयनात्मक purge के लिए, यह सीमित संख्या में संदेश पढ़ता है, बासी वालों को संग्रहीत और स्वीकृत करता है, अभी भी वांछित वालों को फिर से प्रकाशित करता है, और रिपोर्ट करता है कि उसने क्या किया। purge के दौरान आरक्षण सर्विस रोकी जाती है ताकि वह संदेशों के लिए purger से होड़ न करे।

## उदाहरण

broker client एक interface के पीछे अमूर्त है। `purgeAll` मूल purge ऑपरेशनों से मैप होता है; `receive` और `ack` चयनात्मक मामले का समर्थन करते हैं।

```typescript
export interface QueuedMessage {
  messageId: string;
  enqueuedAt: Date;
  headers: Record<string, string>;
  body: unknown;
}

export interface QueueClient {
  purgeAll(queue: string): Promise<void>;
  approximateDepth(queue: string): Promise<number>;
  receive(queue: string, max: number, waitMs: number): Promise<QueuedMessage[]>;
  ack(queue: string, message: QueuedMessage): Promise<void>;
  send(queue: string, message: Omit<QueuedMessage, "messageId" | "enqueuedAt">): Promise<void>;
}

export interface Archive {
  save(queue: string, message: QueuedMessage, reason: string): Promise<void>;
}

export interface PurgeReport {
  queue: string;
  inspected: number;
  removed: number;
  kept: number;
  dryRun: boolean;
}

export interface SelectivePurgeOptions {
  shouldRemove: (message: QueuedMessage) => boolean;
  reason: string;
  dryRun?: boolean;
  batchSize?: number;
}

export class ChannelPurger {
  constructor(
    private readonly client: QueueClient,
    private readonly archive: Archive,
    private readonly audit: (report: PurgeReport, actor: string) => void,
  ) {}

  async purgeAll(queue: string, actor: string): Promise<PurgeReport> {
    const depth = await this.client.approximateDepth(queue);
    await this.client.purgeAll(queue);
    const report = { queue, inspected: depth, removed: depth, kept: 0, dryRun: false };
    this.audit(report, actor);
    return report;
  }

  async purgeWhere(queue: string, actor: string, options: SelectivePurgeOptions): Promise<PurgeReport> {
    const { shouldRemove, reason, dryRun = false, batchSize = 100 } = options;
    // Snapshot the depth so republished keepers are not read again forever.
    let remaining = await this.client.approximateDepth(queue);
    const report: PurgeReport = { queue, inspected: 0, removed: 0, kept: 0, dryRun };

    while (remaining > 0) {
      const batch = await this.client.receive(queue, Math.min(batchSize, remaining), 1_000);
      if (batch.length === 0) break;

      for (const message of batch) {
        remaining--;
        report.inspected++;
        if (shouldRemove(message)) {
          report.removed++;
          if (!dryRun) await this.archive.save(queue, message, reason);
        } else {
          report.kept++;
          if (!dryRun) {
            await this.client.send(queue, { headers: message.headers, body: message.body });
          }
        }
        // In a dry run, skip ack so the message becomes visible again after its lock expires.
        if (!dryRun) await this.client.ack(queue, message);
      }
    }

    this.audit(report, actor);
    return report;
  }
}
```

रुकावट के बाद, संचालक पहले एक dry run चलाता है यह देखने के लिए कि कितने आरक्षण बासी हैं, फिर आरक्षण सर्विस के रुके रहते उसे वास्तव में चलाता है।

```typescript
declare const client: QueueClient;
declare const archive: Archive;
declare function pauseConsumers(queue: string): Promise<void>;
declare function resumeConsumers(queue: string): Promise<void>;

const purger = new ChannelPurger(client, archive, (report, actor) =>
  console.info(JSON.stringify({ event: "channel-purge", actor, ...report })),
);

const cutoff = new Date(Date.now() - 60_000); // the web store gave up after 30 seconds
const staleReservations: SelectivePurgeOptions = {
  shouldRemove: (m) => m.enqueuedAt < cutoff,
  reason: "reservation requests abandoned by callers during migration outage",
};

await pauseConsumers("inventory.reservations");
try {
  const preview = await purger.purgeWhere("inventory.reservations", "ops:jlee", { ...staleReservations, dryRun: true });
  console.info(`would remove ${preview.removed}, keep ${preview.kept}`);
  await purger.purgeWhere("inventory.reservations", "ops:jlee", staleReservations);
} finally {
  await resumeConsumers("inventory.reservations");
}
```

एक टेस्ट suite में, purger एक fixture है जो हर टेस्ट से पहले चलता है, ताकि कोई टेस्ट दूसरे का बचा हुआ विरासत में न पाए।

```typescript
declare function beforeEach(fn: () => Promise<void>): void;

const TEST_QUEUES = ["payments.requests", "payments.replies"] as const;

beforeEach(async () => {
  await Promise.all(TEST_QUEUES.map((q) => purger.purgeAll(q, "test-fixture")));
});
```

चयनात्मक purge में तीन विवरण मायने रखते हैं। गहराई snapshot loop को सीमित करता है, क्योंकि फिर से प्रकाशित रखे गए संदेश queue के पीछे जाते हैं और अन्यथा फिर से पढ़े जाते। एक रखा गया संदेश मूल की स्वीकृति से पहले फिर से प्रकाशित होता है, इसलिए बीच में एक crash एक संदेश खोने के बजाय उसे डुप्लिकेट करता है, जिसे एक [idempotent](https://en.wikipedia.org/wiki/Idempotence) उपभोक्ता सोख सकता है। और फिर से प्रकाशित करना संदेश क्रम बदलता है, जो स्वतंत्र आरक्षणों के लिए स्वीकार्य है लेकिन एक क्रमित stream के लिए नहीं।

## कब उपयोग करें

- स्वचालित टेस्ट एक broker साझा करते हैं और उन्हें एक [test fixture](https://en.wikipedia.org/wiki/Test_fixture) चरण के रूप में एक ख़ाली, ज्ञात चैनल स्टेट से शुरू करना होगा।
- एक घटक एक निजी या reply चैनल का मालिक है और शुरू होने पर पिछले run द्वारा छोड़ा कुछ भी फेंकना चाहिए।
- एक रुकावट के बाद, एक backlog उस काम से बना है जिसे कॉलर पहले ही छोड़ चुके हैं, और उसे संसाधित करना नुक़सान करेगा।
- एक बग या ग़लत कॉन्फ़िगरेशन ने ऐसे संदेश प्रकाशित किए जिन्हें संसाधित नहीं होना चाहिए, जैसे एक [टेस्ट मैसेज](../टेस्ट-मैसेज/) जाँच से लीक हुआ टेस्ट ट्रैफ़िक।
- एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) की समीक्षा हो चुकी है और उसकी सामग्री बेकार पुष्ट है।

## कब उपयोग न करें

- बासीपन संदेश भेजते समय तय किया जा सकता है। [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) उपयोग करें और broker को संदेश स्वचालित रूप से फेंकने दें।
- किसी उपभोक्ता को हमेशा कुछ संदेश गिराने चाहिए। वह एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) है, प्रवाह का एक स्थायी हिस्सा।
- आप निश्चित नहीं हैं कि संदेश वांछित हैं या नहीं। उन्हें पहले एक धारण चैनल पर ले जाएँ या संग्रहीत करें; एक purge पूर्ववत नहीं किया जा सकता।
- चैनल एक साझा log है, जैसे एक Kafka topic, जिसे कई स्वतंत्र उपभोक्ता पढ़ते हैं। रिकॉर्ड हटाना सभी को प्रभावित करता है; अपने उपभोक्ता offsets reset करना आमतौर पर सही क़दम है।
- purge करना दैनिक संचालन का एक नियमित हिस्सा है। वह upstream एक डिज़ाइन दोष की ओर इशारा करता है, जैसे लापता timeouts या कभी न रुकने वाले प्रेषक।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बची स्टेट हटाकर टेस्ट को निर्धारक बनाता है | अपरिवर्तनीय; एक ग़लत production purge वास्तविक काम खोता है |
| एक रुकावट के बाद बासी काम को संसाधित होने से रोकता है | चयनात्मक purge धीमा है और आमतौर पर रखे संदेशों को फिर से क्रमबद्ध करता है |
| सरल: अधिकांश brokers पर मूल purge ऑपरेशन मौजूद हैं | जब तक रोके न जाएँ, सक्रिय उपभोक्ताओं से होड़ करता है |
| startup purges निजी reply चैनलों को साफ़ रखते हैं | नियमित रूप से उपयोग होने पर upstream डिज़ाइन समस्याएँ छिपाता है |
| संग्रहण के साथ, हटाने को समीक्षा योग्य बनाता है | मूल पूर्ण purges अक्सर asynchronous या दर-सीमित होते हैं |

केंद्रीय तनाव स्वच्छता और सुरक्षा के बीच है। एक purge एक चैनल को एक ज्ञात स्टेट में लाने का सबसे तेज़ तरीक़ा है, और आपको चाहिए था ऐसे काम को नष्ट करने का भी सबसे तेज़ तरीक़ा। टेस्ट परिवेशों में पूर्ण purges आसान और production में जानबूझकर कठिन बनाएँ: एक कर्ता नाम आवश्यक करें, एक dry run के साथ चयनात्मक purges को प्राथमिकता दें, हटाने से पहले संग्रहीत करें, और हर purge को [कंट्रोल बस](../कंट्रोल-बस/) पर दर्ज करें। अगर आप स्वयं को एक ही production चैनल को अक्सर purge करते पाएँ, तो कारण ठीक करें, आमतौर पर [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) या एक कॉलर-पक्ष timeout के साथ जिसे निर्माता देख सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपने broker के purge अर्थ जानें।** मूल purges asynchronous और दर-सीमित हो सकते हैं। उदाहरण के लिए, Amazon SQS एक purge अनुरोध के बाद संदेश हटाने में 60 सेकंड तक ले सकता है, और हर 60 सेकंड में प्रति queue एक purge की अनुमति देता है। जो टेस्ट purge करते हैं और तुरंत प्रकाशित करते हैं उन्हें इसका हिसाब रखना होगा, या प्रति टेस्ट run एक ताज़ा queue उपयोग करनी होगी।
- **जब संभव हो टेस्ट के लिए एक ताज़ा चैनल को प्राथमिकता दें।** प्रति टेस्ट run एक अद्वितीय नाम वाली अस्थायी queue बनाना purge पूरी तरह टालता है और runs को समानांतर में चलने देता है।
- **पहले उपभोक्ताओं को रोकें।** वरना purger और उपभोक्ता होड़ करते हैं, और कुछ बासी संदेश फिर भी संसाधित होते हैं।
- **जाँचें कि उड़ान में संदेशों के साथ क्या होता है।** brokers भिन्न हैं। Amazon SQS का `PurgeQueue` उड़ान में संदेश भी हटाता है, जबकि एक RabbitMQ purge केवल डिलीवरी के लिए तैयार संदेश हटाता है, इसलिए पहुँचाए गए लेकिन अस्वीकृत संदेश वापस आ सकते हैं अगर उनका उपभोक्ता विफल हो।
- **production की रक्षा करें।** स्पष्ट पुष्टि आवश्यक करें, अनुमतियाँ सीमित करें, और एक टेस्ट परिवेश के बाहर किसी भी purge पर alert करें।
- **purger को टेस्ट करना।** सत्यापित करें कि एक dry run कुछ नहीं बदलता, कि रखे संदेश फिर से प्रकाशन और स्वीकृति के बीच एक crash से बचते हैं, और कि नया ट्रैफ़िक प्राप्त करने वाली queue पर loop समाप्त होता है।

## ज्ञात उपयोग

- अमेज़न SQS एक `PurgeQueue` API कार्रवाई देता है जो एक queue के सभी संदेश हटाती है।
- रैबिटएमक्यू `rabbitmqctl purge_queue`, प्रबंधन interface, और AMQP `queue.purge` method के ज़रिए एक queue purge करना सपोर्ट करता है।
- गूगल क्लाउड Pub/Sub आपको एक timestamp पर seek करके एक सदस्यता का backlog purge करने देता है, जो पहले के संदेशों को स्वीकृत चिह्नित करता है।
- अपाचे काफ़्का में कोई queue-शैली purge नहीं, लेकिन `kafka-delete-records` उपकरण और admin API का delete-records ऑपरेशन एक partition में दिए offset से पहले के रिकॉर्ड हटाते हैं।

## संबंधित पैटर्न

- [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/): बासी संदेशों का स्वचालित, प्रति-संदेश हटाना; अक्सर बेहतर दीर्घकालिक सुधार।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): अपहुँचाने योग्य संदेशों को समीक्षा के लिए अलग रखता है; एक purger समीक्षा के बाद उसे साफ़ करता है।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): अपठनीय संदेशों को अलग रखता है; समीक्षा-फिर-purge के लिए एक और उम्मीदवार।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): अवांछित संदेशों का स्थायी, प्रवाह-में हटाना।
- [कंट्रोल बस](../कंट्रोल-बस/): वह परिचालन चैनल जिसके ज़रिए purges ट्रिगर और दर्ज होते हैं।
- [टेस्ट मैसेज](../टेस्ट-मैसेज/): टेस्ट ट्रैफ़िक जिसे अलगाव विफल होने पर एक purger को साफ़ करना पड़ सकता है।
- [मैसेज स्टोर](../मैसेज-स्टोर/): जहाँ एक सावधान purger हटाई चीज़ें संग्रहीत करता है।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): वह चैनल टाइप जहाँ purge सबसे आम और सबसे कम आश्चर्यजनक है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Channel Purger”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelPurger.html>
- Gregor Hohpe और Bobby Woolf, “Message Expiration”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Amazon Web Services, “PurgeQueue”, Amazon Simple Queue Service API Reference। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_PurgeQueue.html>
- RabbitMQ दस्तावेज़ीकरण, “rabbitmqctl(8)”। <https://www.rabbitmq.com/docs/man/rabbitmqctl.8>
- RabbitMQ दस्तावेज़ीकरण, “Queues”। <https://www.rabbitmq.com/docs/queues>
- Google Cloud, “Replay and purge messages with seek”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/replay-overview>
- Apache Kafka दस्तावेज़ीकरण। <https://kafka.apache.org/documentation/>
- Wikipedia, “Message queue”। <https://en.wikipedia.org/wiki/Message_queue>

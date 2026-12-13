---
title: नॉइज़ी नेबर
slug: नॉइज़ी-नेबर
category: anti-patterns
kind: anti-pattern
summary: एक साझा सिस्टम में एक tenant या workload एक सामान्य संसाधन का इतना अधिक उपभोग करता है कि अन्य tenants ख़राब प्रदर्शन देखते हैं।
aliases:
  - नॉइज़ी नेबर
  - शोरगुल वाला पड़ोसी
  - शोरगुल वाला टेनेंट
  - संसाधन भक्षक
  - Noisy Neighbor
  - Noisy Tenant
  - Resource Hog
tags:
  - performance
  - multitenancy
  - cloud
  - isolation
related:
  - मल्टीटेनेंसी
  - बल्कहेड
  - थ्रॉटलिंग
  - रेट-लिमिटिंग
  - शफ़ल-शार्डिंग
  - डिप्लॉयमेंट-स्टैम्प
  - प्रायोरिटी-क्यू
  - क्यू-आधारित-लोड-लेवलिंग
---
# नॉइज़ी नेबर

## सारांश

एक noisy neighbor एक tenant, ग्राहक, या workload है जिसकी साझा infrastructure पर गतिविधि बाक़ी सबके अनुभव को ख़राब करती है। एक [multitenant](https://en.wikipedia.org/wiki/Multitenancy) सिस्टम में, tenants CPUs, database connections, queues, caches, और network links साझा करते हैं। जब कुछ भी सीमित नहीं करता कि कोई एक tenant उनमें से कितना ले सकता है, तो एक tenant का bulk import, बेलगाम script, या traffic spike हर tenant का outage बन जाता है। anti-pattern व्यस्त tenant नहीं है; यह वह डिज़ाइन है जो एक व्यस्त tenant को बाक़ी को बाहर धकेलने देता है।

## अन्य नाम

Microsoft का Azure Architecture Center इसे Noisy Neighbor antipattern के रूप में वर्णित करता है। वही शब्द उन virtual machines के लिए उपयोग किया जाता है जो एक भौतिक host साझा करती हैं, जहाँ एक guest का disk या cache उपयोग उसके पड़ोसियों को धीमा करता है। आप “शोरगुल वाला टेनेंट” (noisy tenant), “संसाधन भक्षक” (resource hog), या “वह ग्राहक जिसने export चलाया” भी सुनेंगे।

## लक्षण

- **प्रदर्शन समस्याएँ जो एक ग्राहक की गतिविधि के साथ आती-जाती हैं।** सभी tenants के लिए latency एक ही समय पर spike करती है, और वे समय एक अकेले tenant के batch jobs या व्यावसायिक घंटों से मेल खाते हैं।
- **स्वस्थ औसत दुखी tenants को छिपाते हैं।** समग्र metrics स्वीकार्य दिखते हैं, लेकिन प्रति-tenant विश्लेषण दिखाता है कि अधिकांश tenants पीड़ित हैं जबकि एक अधिकांश क्षमता का उपभोग कर रहा है।
- **queue प्रतीक्षा समय latency पर हावी हैं।** काम के items एक tenant के हज़ारों items के पीछे एक साझा first-in, first-out queue में बैठते हैं।
- **साझा सीमाएँ अप्रत्याशित रूप से टकराती हैं।** connection pools, एक third party से API कोटा, या database throughput units एक tenant के शिखर के दौरान समाप्त हो जाते हैं।
- **support tickets समूहबद्ध होते हैं।** कई ग्राहक एक साथ धीमेपन की शिकायत करते हैं, और उनमें से किसी ने कुछ असामान्य नहीं किया।
- **कोई “क्षमता का उपयोग कौन कर रहा है?” का उत्तर नहीं दे सकता।** telemetry में एक tenant आयाम नहीं है, इसलिए noisy neighbor अदृश्य है।

## कारण

- **प्रति-tenant सीमाओं के बिना साझा संसाधन।** pools, queues, और worker fleets कुल भार के लिए आकार दिए गए हैं और मानते हैं कि tenants समान व्यवहार करते हैं।
- **बहुत अलग आकारों वाले workloads।** अधिकांश tenants छोटे interactive अनुरोध करते हैं; कुछ उसी पथ पर बड़े exports, imports, या analytics jobs चलाते हैं।
- **वैश्विक first-in, first-out scheduling।** एक अकेली queue आगमन क्रम में काम serve करती है, इसलिए जो सबसे अधिक काम पहले जमा करता है उसे पहले serve किया जाता है।
- **घनी packing की ओर लागत दबाव।** कई tenants को साझा infrastructure पर रखना multitenancy का बिंदु और इसका मुख्य आर्थिक लाभ है। अलगाव की लागत पैसा है, इसलिए यह टाला जाता है।
- **लापता tenant-स्तरीय telemetry।** प्रति-tenant metrics के बिना, कोई असंतुलन तब तक नहीं देखता जब तक यह दुख न दे।
- **असीमित features।** एक API जो बिना pagination या आकार सीमा के “सब कुछ export करें” स्वीकार करता है असीमित संसाधन उपयोग को आमंत्रित करता है।

## परिणाम

- **अप्रत्याशित सेवा स्तर।** आपके service level objectives इस पर निर्भर करते हैं कि सबसे व्यस्त tenant क्या कर रहा है, जिसे आप नियंत्रित नहीं करते।
- **अनुचित परिणाम।** छोटे tenants एक बड़े tenant के उपयोग की कीमत चुकाते हैं, जो भरोसे को कमज़ोर करता है और संविदात्मक प्रतिबद्धताओं का उल्लंघन कर सकता है।
- **महँगा over-provisioning।** सामान्य प्रतिक्रिया एक tenant के शिखरों को सोखने के लिए सबके लिए क्षमता जोड़ना है।
- **escalation और churn।** प्रभावित ग्राहक escalate करते हैं, और कुछ छोड़ देते हैं, जबकि noisy tenant अनजान हो सकता है कि इसने कुछ भी पैदा किया।
- **कठिन घटना प्रतिक्रिया।** अलगाव के बिना, एक अकेले बुरे अभिनेता (या एक अकेले tenant के bug) का सिस्टम-व्यापी विस्फोट दायरा है।

## उदाहरण

एक software-as-a-service (SaaS) invoicing platform tenants को PDF invoice batches बनाने देता है। सभी अनुरोध एक in-memory queue में जाते हैं जिसे workers के एक निश्चित pool द्वारा serve किया जाता है। अधिकांश tenants महीने के अंत में 10 से 50 invoices जमा करते हैं; एक बड़ा tenant 40,000 जमा करता है।

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

export class InvoiceRenderer {
  private readonly queue: InvoiceJob[] = [];
  private active = 0;

  constructor(private readonly concurrency: number) {}

  submit(jobs: InvoiceJob[]): void {
    this.queue.push(...jobs); // one shared FIFO for everyone
    this.pump();
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      renderInvoicePdf(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}
```

महीने की पहली तारीख़ को 9:00 बजे बड़ा tenant 40,000 invoices जमा करता है। प्रति invoice लगभग 200 milliseconds पर 16 workers के साथ, queue को ख़ाली होने में आठ मिनट से अधिक लगते हैं। एक छोटा tenant जो 9:01 पर 12 invoices जमा करता है सभी 40,000 के पीछे प्रतीक्षा करता है। कुछ भी टूटा नहीं है, फिर भी सैकड़ों ग्राहक अपने invoices “अटके” देखते हैं जबकि एक ग्राहक उत्कृष्ट throughput पाता है।

## रीफ़ैक्टर किया गया समाधान

हर tenant को साझा संसाधन का एक सीमित हिस्सा दें, और आगमन क्रम के बजाय tenants में निष्पक्ष रूप से schedule करें। नीचे का scheduler प्रति tenant एक queue रखता है और tenants को round-robin क्रम में serve करता है, इस पर एक सीमा के साथ कि कोई अकेला tenant एक साथ कितने workers पर क़ब्ज़ा कर सकता है। प्रवेश नियंत्रण उन submissions को अस्वीकार करता है जो एक tenant के backlog को एक कोटा से आगे धकेलेंगे, इसलिए caller को एक लगातार बढ़ती queue के बजाय एक स्पष्ट संकेत मिलता है।

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

export class TenantQuotaExceededError extends Error {
  constructor(public readonly tenantId: string, public readonly backlog: number) {
    super(`Tenant ${tenantId} has ${backlog} jobs queued; try again later`);
    this.name = "TenantQuotaExceededError";
  }
}

interface FairSchedulerOptions {
  concurrency: number;          // total workers
  maxActivePerTenant: number;   // cap on workers one tenant can hold
  maxBacklogPerTenant: number;  // admission control
}

export class FairInvoiceScheduler {
  private readonly queues = new Map<string, InvoiceJob[]>();
  private readonly activeByTenant = new Map<string, number>();
  private readonly ring: string[] = []; // tenants with queued work, in round-robin order
  private active = 0;

  constructor(
    private readonly options: FairSchedulerOptions,
    private readonly work: (job: InvoiceJob) => Promise<void>,
  ) {}

  submit(tenantId: string, jobs: InvoiceJob[]): void {
    const queue = this.queues.get(tenantId) ?? [];
    if (queue.length + jobs.length > this.options.maxBacklogPerTenant) {
      throw new TenantQuotaExceededError(tenantId, queue.length);
    }
    if (queue.length === 0) this.ring.push(tenantId);
    queue.push(...jobs);
    this.queues.set(tenantId, queue);
    this.pump();
  }

  private pump(): void {
    let skipped = 0;
    while (this.active < this.options.concurrency && this.ring.length > 0 && skipped < this.ring.length) {
      const tenantId = this.ring.shift()!;
      const queue = this.queues.get(tenantId)!;
      const tenantActive = this.activeByTenant.get(tenantId) ?? 0;

      if (tenantActive >= this.options.maxActivePerTenant) {
        this.ring.push(tenantId); // at its cap; give others a turn
        skipped++;
        continue;
      }

      skipped = 0;
      const job = queue.shift()!;
      if (queue.length > 0) this.ring.push(tenantId);
      else this.queues.delete(tenantId);

      this.active++;
      this.activeByTenant.set(tenantId, tenantActive + 1);
      this.work(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.activeByTenant.set(tenantId, (this.activeByTenant.get(tenantId) ?? 1) - 1);
          this.pump();
        });
    }
  }
}

// Usage: 16 workers, no tenant may hold more than 6, backlog capped at 50,000.
declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

const scheduler = new FairInvoiceScheduler(
  { concurrency: 16, maxActivePerTenant: 6, maxBacklogPerTenant: 50_000 },
  renderInvoicePdf,
);

export function handleBatchRequest(tenantId: string, invoiceIds: string[]): { status: number; body: string } {
  try {
    scheduler.submit(tenantId, invoiceIds.map((invoiceId) => ({ tenantId, invoiceId })));
    return { status: 202, body: "accepted" };
  } catch (error) {
    if (error instanceof TenantQuotaExceededError) return { status: 429, body: error.message };
    throw error;
  }
}
```

अब बड़ा tenant 16 में से अधिकतम 6 workers का उपयोग करता है, इसका batch फिर भी समाप्त होता है (8 के बजाय लगभग 22 मिनट में), और छोटे tenant के 12 invoices एक सेकंड के अंश के भीतर शुरू होते हैं। जब कोई और व्यस्त नहीं है, एक और परिष्करण बड़े tenant को निष्क्रिय क्षमता उधार लेने देता है; एक work-conserving scheduler प्रति-tenant सीमा बढ़ाता है जब अन्य queues ख़ाली हैं।

निष्पक्ष scheduling एक परत है। एक पूर्ण दृष्टिकोण आमतौर पर कई को मिलाता है:

- **प्रति-tenant [रेट लिमिटिंग](../रेट-लिमिटिंग/)** किनारे पर, अक्सर एक [token bucket](https://en.wikipedia.org/wiki/Token_bucket) के साथ, ताकि अनुरोध विस्फोट साझा संसाधनों तक पहुँचने से पहले सीमित हों। rate limiting प्रति client एक अनुबंध लागू करता है; [थ्रॉटलिंग](../थ्रॉटलिंग/) काम को ख़राब करने या अस्वीकार करने का व्यापक अभ्यास है जब पूरा सिस्टम क्षमता के निकट होता है। आपको अक्सर दोनों चाहिए।
- **[बल्कहेड](../बल्कहेड/) विभाजन** अलग workload types के लिए, जैसे interactive अनुरोधों और bulk exports के लिए अलग worker pools, ताकि एक batch कभी interactive traffic को भूखा न रख सके।
- **स्तरीय नियुक्ति।** असामान्य उपयोग वाले tenants को समर्पित क्षमता पर ले जाएँ, [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/) या एक समर्पित database का उपयोग करते हुए। कई SaaS products इसे एक प्रीमियम tier के रूप में बेचते हैं।
- **[शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/)** हर tenant को workers या nodes के एक छोटे, यादृच्छिक उपसमुच्चय को सौंपता है, इसलिए एक noisy tenant केवल उन कुछ tenants को प्रभावित करता है जो इसका सटीक उपसमुच्चय साझा करते हैं।
- **[प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/)** handling जब कुछ काम अधिक urgent है, हालाँकि अकेले प्राथमिकता निष्पक्षता नहीं है: एक उच्च-प्राथमिकता noisy tenant फिर भी अपने साथियों को भूखा रखता है।
- **प्रति-tenant telemetry।** हर metric, log, और trace को एक tenant identifier के साथ tag करें। आप उसका प्रबंधन नहीं कर सकते जिसे आप श्रेय नहीं दे सकते।

## कब उपयोग करें

कुछ noisy-neighbor जोखिम स्वीकार करना एक उचित, जानबूझकर समझौता है जब:

- **टेनेंट कुछ, समान, और विश्वसनीय हैं।** तुलनीय वर्कलोड वाली आंतरिक टीमें अभी प्रति-टेनेंट नियंत्रणों को उचित नहीं ठहरा सकतीं।
- **लागत हावी है और सेवा स्तर सर्वोत्तम-प्रयास हैं।** एक मुफ़्त टियर ढीले ढंग से क्षमता साझा कर सकता है, जब तक भुगतान वाले टियर इससे अलग हैं।
- **किसी एक टेनेंट के सापेक्ष अतिरिक्त क्षमता बड़ी है।** अगर सबसे बड़ा टेनेंट सिस्टम का अधिकतम एक छोटा अंश उपयोग कर सकता है, तो प्रतिस्पर्धा दूसरों को अधिक नुक़सान नहीं पहुँचा सकती।
- **आप एक उत्पाद को मान्य कर रहे हैं।** शुरुआत में, सरल साझा इन्फ्रास्ट्रक्चर के साथ भेजें, प्रति-टेनेंट उपयोग को मापें, और वास्तविक असंतुलन देखने पर अलगाव जोड़ें।

## कब उपयोग न करें

- **जब tenants के संविदात्मक सेवा स्तर हैं।** भुगतान करने वाले ग्राहकों को एक दूसरे के व्यवहार पर निर्भर नहीं होना चाहिए।
- **जब workloads परिमाण के क्रमों से भिन्न होते हैं।** bulk jobs और interactive अनुरोधों को एक असीमित pool साझा नहीं करना चाहिए।
- **जब tenants वह कोड या queries चलाते हैं जिन्हें आप नियंत्रित नहीं करते।** user-defined reports, scripts, या integrations असीमित संसाधनों का उपभोग कर सकते हैं।
- **जब एक अकेले tenant का विफलता मोड सबको प्रभावित कर सकता है।** एक ग्राहक के एकीकरण में एक retry loop को कभी एक सिस्टम-व्यापी घटना नहीं बनना चाहिए।

## संबंधित पैटर्न

- [मल्टीटेनेंसी](../मल्टीटेनेंसी/): वह architecture जो noisy neighbors को संभव बनाता है; यह anti-pattern इसका मुख्य परिचालन जोखिम है।
- [बल्कहेड](../बल्कहेड/): संसाधनों को विभाजित करता है ताकि एक उपभोक्ता वह समाप्त न कर सके जो दूसरों को चाहिए।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): किनारे पर हर tenant की अनुरोध दर को सीमित करता है।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): सिस्टम-व्यापी नियंत्रण जो क्षमता समाप्त होने पर काम को अस्वीकार या ख़राब करता है।
- [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/): सीमित करता है कि कितने tenants किसी एक noisy वाले के साथ भाग्य साझा करते हैं।
- [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/): बड़े tenants को stack की उनकी अपनी प्रति पर ले जाता है।
- [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/): काम को महत्व द्वारा क्रमित करता है, निष्पक्ष scheduling का पूरक।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): विस्फोटों को सुचारू करता है, लेकिन उदाहरण में साझा FIFO बनने से बचने के लिए प्रति-tenant निष्पक्षता चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Noisy Neighbor antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Microsoft, “Architect multitenant solutions on Azure”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft, “Bulkhead pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- David Yanacek, “Fairness in multi-tenant systems”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Colm MacCárthaigh, “Workload isolation using shuffle-sharding”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”, जो प्रति-ग्राहक सीमाओं को कवर करता है। <https://sre.google/sre-book/handling-overload/>
- Wikipedia, “Multitenancy”। <https://en.wikipedia.org/wiki/Multitenancy>
- Wikipedia, “Cloud computing issues”, जो tenants के बीच प्रदर्शन हस्तक्षेप पर चर्चा करता है। <https://en.wikipedia.org/wiki/Cloud_computing_issues>

---
title: फ़ेलओवर
slug: फ़ेलओवर
category: resilience
kind: pattern
summary: एक महत्वपूर्ण component की एक अतिरेक कॉपी तैयार रखें, पहचानें कि सक्रिय वाला कब विफल होता है, और काम को कॉपी पर स्विच करें, यह सुनिश्चित करते हुए कि पुराना ऐसा कार्य करता न रहे मानो वह अभी भी प्रभारी हो।
aliases:
  - फ़ेलओवर
  - विफलता-स्थानांतरण
  - सक्रिय-निष्क्रिय फ़ेलओवर
  - Failover
  - Active-Passive Failover
  - Primary-Standby Failover
  - Switchover
tags:
  - availability
  - redundancy
  - disaster-recovery
  - distributed-systems
related:
  - लीडर-चुनाव
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - फ़ेंसिंग-टोकन
  - हार्टबीट
  - स्टैटिक-स्टेबिलिटी
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - फ़ॉलबैक
  - लीज़
---
# फ़ेलओवर

## सारांश

फ़ेलओवर एक विफल component से काम को एक अतिरेक standby पर स्विच करना है जो वही काम कर सके। एक पूरे फ़ेलओवर के चार चरण हैं: पहचानें कि सक्रिय component विफल हो गया है, तय करें कि स्विच करना सही प्रतिक्रिया है, standby को पदोन्नत करें और clients को उस पर पुनर्निर्देशित करें, और पुराने component को fence करें ताकि वह काम स्वीकार करता न रहे। अधिकांश कठिनाई, और स्वयं फ़ेलओवर से होने वाले अधिकांश outages, पहचान और fencing चरणों में रहते हैं।

## अन्य नाम

सक्रिय-निष्क्रिय फ़ेलओवर (active-passive failover), प्राथमिक-standby फ़ेलओवर (primary-standby failover)। एक नियोजित, जानबूझकर स्विच (रखरखाव या एक अभ्यास के लिए) को अक्सर *switchover* कहते हैं; मूल के उबरने के बाद वापस स्विच करना *failback* है।

## उद्देश्य

एक ऐसे component के खोने के बाद सर्विस जल्दी बहाल करें जिसका बस पुनःप्रयास नहीं हो सकता, जैसे एक प्राथमिक डेटाबेस, एक load balancer, या एक पूरा data center, उसकी भूमिका को पहले से तैयार एक समतुल्य component पर ले जाकर।

## समस्या

एक online दुकान अपने ऑर्डर एक अकेले प्राथमिक डेटाबेस में रखती है। दूसरे availability zone में एक standby सर्वर [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) के ज़रिए प्राथमिक से बदलावों की एक निरंतर धारा प्राप्त करता है। रात 2:13 पर प्राथमिक का disk controller विफल होता है। हर write विफल होता है, checkout रुकता है, और on-call इंजीनियर को page किया जाता है।

आगे जो होता है वह outage की लंबाई तय करता है। अगर standby को पदोन्नत करना एक चालीस-चरण runbook है, तो दुकान एक घंटा बंद है। अगर पदोन्नति स्वचालित है, तो दुकान तीस सेकंड में वापस हो सकती है, और वहीं से सूक्ष्म समस्याएँ शुरू होती हैं। क्या प्राथमिक वास्तव में मृत था, या monitor का नेटवर्क link अस्थिर था? अगर पुराना प्राथमिक अभी भी जीवित है और कुछ application सर्वर अभी भी उस पर लिखते हैं, तो अब आपके पास ऑर्डर स्वीकार करते दो प्राथमिक हैं, एक स्थिति जिसे [split-brain](https://en.wikipedia.org/wiki/Split-brain_(computing)) कहते हैं। अगर प्रतिकृति asynchronous थी, तो पुराने प्राथमिक पर पुष्ट ऑर्डरों के अंतिम कुछ सेकंड कभी standby तक नहीं पहुँचे; पदोन्नति के बाद वे ऑर्डर चले गए, या बदतर, वे बाद में वापस आते हैं और टकराते हैं।

GitHub की अक्टूबर 2018 की घटना दाँव दिखाती है। एक 43-सेकंड के नेटवर्क व्यवधान ने उसके डेटाबेस tooling को दूसरे region में replicas पदोन्नत करने पर मजबूर किया; कुछ writes केवल मूल प्राथमिकों पर पहुँचे थे, और डेटा के दोनों समूहों का मिलान 24 घंटे से अधिक की घटी सर्विस का कारण बना। फ़ेलओवर आवश्यक है, और एक लापरवाह फ़ेलओवर एक छोटी झपक को एक लंबे outage में बदल सकता है।

## संदर्भ और प्रभावी कारक

- **कुछ components stateless नहीं बनाए जा सकते।** एक डेटाबेस प्राथमिक, एक message broker leader, या एक भुगतान hardware security module स्टेट रखता है; आप बस शुरुआत से एक और शुरू नहीं कर सकते।
- **पहचान अनिश्चित है।** एक वितरित सिस्टम में, एक धीमा node और एक मृत node बाहर से एक जैसे दिखते हैं। हर detector गति का झूठे alarms से सौदा करता है।
- **प्रतिकृति में एक विलंब है।** asynchronous प्रतिकृति के साथ, standby थोड़ा पीछे है; उसे पदोन्नत करना अंतर खोता है। synchronous प्रतिकृति उससे बचती है लेकिन हर write में latency जोड़ती है।
- **दो leaders किसी के न होने से बदतर हैं।** split-brain डेटा को ऐसे तरीक़ों से दूषित करता है जिन्हें सुलझाने में दिन लग सकते हैं।
- **पुनर्प्राप्ति समय और पुनर्प्राप्ति बिंदु दोनों मायने रखते हैं।** [recovery time objective](https://en.wikipedia.org/wiki/Recovery_time_objective) (RTO) सीमित करता है कि आप कितनी देर बंद रह सकते हैं; [recovery point objective](https://en.wikipedia.org/wiki/Recovery_point_objective) (RPO) सीमित करता है कि आप कितना डेटा खो सकते हैं।
- **standbys पैसा ख़र्च करते हैं और सड़ते हैं।** एक standby जो कभी ट्रैफ़िक नहीं परोसता उसका हर दिन भुगतान होता है और ज़रूरत पड़ने पर शायद काम न करे।

## समाधान

एक standby चलाएँ जिसे कार्यभार संभालने के लिए सक्रिय component के पर्याप्त पास रखा जाए, और स्विच को स्वचालित करें (या कम से कम script करें)। चारों चरणों में से हर एक को स्पष्ट रूप से डिज़ाइन करें।

1. **पहचानें।** सक्रिय component की एक [हार्टबीट](../हार्टबीट/) या एक से अधिक दृष्टिकोण बिंदुओं से health checks के साथ निगरानी करें। उसे मृत घोषित करने से पहले कई लगातार विफलताएँ आवश्यक करें, ताकि एक गिरा packet एक फ़ेलओवर ट्रिगर न करे।
2. **तय करें।** नए सक्रिय component को एक अकेले प्राधिकार के ज़रिए चुनें: उम्मीदवारों के बीच एक [लीडर चुनाव](../लीडर-चुनाव/), एक consensus-समर्थित समन्वय भंडार, या एक मानव। सबसे कम प्रतिकृति विलंब वाला standby पसंद करें, और बहुत पीछे वाले को पदोन्नत करने से मना करें अगर डेटा हानि आपके RPO से अधिक होगी।
3. **पदोन्नत और पुनर्निर्देशित करें।** standby को लिखने योग्य बनाएँ, फिर clients को उस पर इंगित करें: एक DNS record अपडेट करें, एक virtual IP पता स्थानांतरित करें, एक सर्विस registry में मान बदलें, या clients से स्वयं वर्तमान प्राथमिक खोजवाएँ।
4. **Fence करें।** सुनिश्चित करें कि पुराना सक्रिय component काम स्वीकार न कर सके, भले ही वह वापस आए। तकनीकें उसके पास के एक [लीज़](../लीज़/) को रद्द करने से, भंडारण से एक पुराने [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) के साथ writes अस्वीकार करवाने तक, उसकी बिजली काटने (STONITH: “दूसरे node के सिर में गोली मारो”) तक हैं।

प्रतिभागी हैं:

- **सक्रिय (प्राथमिक) component**: ट्रैफ़िक परोसता है।
- **Standby components**: hot (चलता, प्रतिकृत, तुरंत तैयार), warm (चलता, कुछ तैयारी चाहिए), या cold (माँग पर backups से प्रावधानित)। गर्म तेज़ और महँगा है।
- **विफलता detector**: सक्रिय component पर नज़र रखता है।
- **फ़ेलओवर समन्वयक**: अकेला, प्राधिकृत निर्णय लेता है और उसे रिकॉर्ड करता है, आमतौर पर एक एकदिष्ट रूप से बढ़ती epoch संख्या के साथ।
- **पुनर्निर्देशन तंत्र**: clients नया सक्रिय component कैसे पाते हैं।
- **Fencing तंत्र**: पुराने सक्रिय component को कार्य करने से कैसे रोका जाता है।

फ़ेलओवर कई संबंधित पैटर्नों के बीच बैठता है। [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) standby पैदा करता है; फ़ेलओवर उसे उपयोग करता है। [लीडर चुनाव](../लीडर-चुनाव/) “तय करें” चरण को सुरक्षित बनाने का एक तरीक़ा है। [फ़ॉलबैक](../फ़ॉलबैक/) एक *अलग*, आमतौर पर घटे, व्यवहार पर स्विच करता है (एक cached क़ीमत, एक डिफ़ॉल्ट); फ़ेलओवर उसी component की एक *समतुल्य* कॉपी पर स्विच करता है। [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) ऐसे डिज़ाइनों का तर्क देता है जहाँ फ़ेलओवर एक ग़ैर-घटना है क्योंकि हर replica पहले से ट्रैफ़िक परोसती है (active-active) और क्षमता पूर्व-प्रावधानित है। [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) जैसे नियोजित ट्रैफ़िक स्विच विफलताओं के बजाय releases के लिए वही पुनर्निर्देशन यांत्रिकी उपयोग करते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant App as Order service
    participant Coord as Coordination store
    participant Ctl as Failover controller
    participant P as Primary (epoch 7)
    participant S as Standby
    App->>Coord: who is primary?
    Coord-->>App: P, epoch 7
    App->>P: write order (epoch 7)
    Ctl->>P: health check
    Note over P: disk controller fails
    Ctl->>P: health check (fails 3 times)
    Ctl->>S: check health and replication lag
    Ctl->>Coord: compare-and-set epoch 7 to 8, primary = S
    Ctl->>P: fence (best effort)
    Ctl->>S: promote with epoch 8
    Coord-->>App: change: S, epoch 8
    App->>S: write order (epoch 8)
```

समन्वय भंडार सत्य का एकमात्र स्रोत है। controller बार-बार विफलताओं के बाद ही प्राथमिक को मृत घोषित करता है, निर्णय को एक compare-and-set से रिकॉर्ड करता है जो epoch बढ़ाता है (ताकि दो controllers दोनों न जीत सकें), पुराने प्राथमिक को fence करता है, और standby को पदोन्नत करता है। applications भंडार पर नज़र रखते हैं और स्विच करते हैं। epoch हर write के साथ यात्रा करता है, इसलिए जागने वाले एक बासी प्राथमिक को पहचाना और अस्वीकार किया जा सकता है।

## उदाहरण

यह TypeScript फ़ेलओवर controller एक ऑर्डर डेटाबेस जोड़ी प्रबंधित करता है। समन्वय भंडार (etcd, ZooKeeper, Consul, या सशर्त अपडेट वाली एक डेटाबेस table) compare-and-set देता है; डेटाबेस प्रशासन client विक्रेता के promote और fence ऑपरेशनों को लपेटता है।

```typescript
export interface DbNode {
  id: string;
  host: string;
}

export interface ClusterState {
  primaryId: string;
  epoch: number; // increases on every failover; doubles as a fencing token
}

export interface CoordinationStore {
  read(): Promise<ClusterState>;
  compareAndSet(expectedEpoch: number, next: ClusterState): Promise<boolean>;
  watch(listener: (state: ClusterState) => void): void;
}

export interface DatabaseAdmin {
  ping(node: DbNode, signal: AbortSignal): Promise<void>;
  replicationLagBytes(node: DbNode): Promise<number>;
  promote(node: DbNode, epoch: number): Promise<void>;
  fence(node: DbNode, epoch: number, signal: AbortSignal): Promise<void>;
}

export interface FailoverOptions {
  failureThreshold: number;  // consecutive failed checks before acting
  checkTimeoutMs: number;
  maxLagBytes: number;       // refuse promotions that would lose more than this (the RPO)
  cooldownMs: number;        // minimum time between failovers, to prevent flapping
}

export class FailoverController {
  private consecutiveFailures = 0;
  private lastFailoverAt = 0;

  constructor(
    private readonly nodes: Map<string, DbNode>,
    private readonly store: CoordinationStore,
    private readonly admin: DatabaseAdmin,
    private readonly options: FailoverOptions,
    private readonly alert: (message: string) => void,
  ) {}

  async check(): Promise<void> {
    const state = await this.store.read();
    const primary = this.nodes.get(state.primaryId);
    if (!primary) throw new Error(`unknown primary ${state.primaryId}`);

    try {
      await this.admin.ping(primary, AbortSignal.timeout(this.options.checkTimeoutMs));
      this.consecutiveFailures = 0;
      return;
    } catch {
      this.consecutiveFailures++;
    }
    if (this.consecutiveFailures < this.options.failureThreshold) return;
    if (Date.now() - this.lastFailoverAt < this.options.cooldownMs) {
      this.alert("primary unhealthy but failover is in cooldown; human decision needed");
      return;
    }
    await this.failOver(state, primary);
  }

  private async failOver(state: ClusterState, oldPrimary: DbNode): Promise<void> {
    const candidate = await this.pickCandidate(oldPrimary.id);
    if (!candidate) {
      this.alert("primary down and no standby is healthy and caught up; not failing over");
      return;
    }

    const next: ClusterState = { primaryId: candidate.id, epoch: state.epoch + 1 };
    if (!(await this.store.compareAndSet(state.epoch, next))) return; // another controller acted

    try {
      await this.admin.fence(oldPrimary, next.epoch, AbortSignal.timeout(this.options.checkTimeoutMs));
    } catch {
      // Unreachable nodes cannot be fenced directly; the epoch check on writes still protects us.
    }
    await this.admin.promote(candidate, next.epoch);
    this.consecutiveFailures = 0;
    this.lastFailoverAt = Date.now();
    this.alert(`failed over from ${oldPrimary.id} to ${candidate.id} (epoch ${next.epoch})`);
  }

  private async pickCandidate(excludeId: string): Promise<DbNode | undefined> {
    let best: { node: DbNode; lag: number } | undefined;
    for (const node of this.nodes.values()) {
      if (node.id === excludeId) continue;
      try {
        await this.admin.ping(node, AbortSignal.timeout(this.options.checkTimeoutMs));
        const lag = await this.admin.replicationLagBytes(node);
        if (lag <= this.options.maxLagBytes && (!best || lag < best.lag)) best = { node, lag };
      } catch {
        // unhealthy standby; skip it
      }
    }
    return best?.node;
  }
}
```

application पक्ष समन्वय भंडार का अनुसरण करता है और हर write के साथ epoch भेजता है। डेटाबेस (या उसके सामने एक पतला proxy) ऐसे writes अस्वीकार करता है जिनका epoch उसके देखे उच्चतम से कम है, जो एक पुनर्जीवित पुराने प्राथमिक को ऑर्डर स्वीकार करने से रोकता है।

```typescript
export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export class StaleEpochError extends Error {}

export interface OrdersConnection {
  insertOrder(order: Order, epoch: number): Promise<void>; // throws StaleEpochError if fenced
}

export class OrderRepository {
  private state: ClusterState;

  constructor(
    initial: ClusterState,
    store: CoordinationStore,
    private readonly connect: (nodeId: string) => OrdersConnection,
  ) {
    this.state = initial;
    store.watch((next) => {
      if (next.epoch > this.state.epoch) this.state = next;
    });
  }

  async save(order: Order): Promise<void> {
    const { primaryId, epoch } = this.state;
    try {
      await this.connect(primaryId).insertOrder(order, epoch);
    } catch (error) {
      if (error instanceof StaleEpochError && this.state.epoch > epoch) {
        // A failover happened while we were writing; retry once on the new primary.
        await this.connect(this.state.primaryId).insertOrder(order, this.state.epoch);
        return;
      }
      throw error;
    }
  }
}

declare const nodes: Map<string, DbNode>;
declare const store: CoordinationStore;
declare const admin: DatabaseAdmin;
declare const pager: { page(message: string): void };
declare function openConnection(nodeId: string): OrdersConnection;

const controller = new FailoverController(nodes, store, admin, {
  failureThreshold: 3,
  checkTimeoutMs: 2_000,
  maxLagBytes: 1_048_576,
  cooldownMs: 15 * 60_000,
}, (message) => pager.page(message));
setInterval(() => void controller.check().catch((e: unknown) => pager.page(String(e))), 5_000);

const orders = new OrderRepository(await store.read(), store, openConnection);
await orders.save({ id: "ord_8812", customerId: "cus_42", totalCents: 12_500 });
```

इस कोड के तीन विकल्प अधिकांश सुरक्षा ढोते हैं। विफलता सीमा और timeouts का मतलब है कि एक वास्तविक फ़ेलओवर लगभग पंद्रह सेकंड लेता है, जो संभव से धीमा है और एक झपक पर fire होने की बहुत कम संभावना वाला। cooldown का मतलब है कि controller आगे-पीछे नहीं झूलेगा; पंद्रह मिनट के भीतर एक दूसरी विफलता एक मानव के पास जाती है। और epoch, compare-and-set से रिकॉर्ड और हर write पर जाँचा, split-brain को पहचानने योग्य और हानिरहित बनाता है भले ही पुराने प्राथमिक तक fence करने के लिए न पहुँचा जा सके। `save` में पुनःप्रयास केवल इसलिए सुरक्षित है क्योंकि एक निश्चित ID के साथ एक ऑर्डर डालना idempotent है।

## कब उपयोग करें

- एक stateful component (डेटाबेस प्राथमिक, broker leader, singleton scheduler) एक [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure) है और सस्ते में active-active नहीं बनाया जा सकता।
- आपका RTO विफल component को सुधारने या फिर से बनाने में लगने वाले समय से छोटा है।
- आप synchronous या कम-विलंब asynchronous प्रतिकृति के ज़रिए अपना RPO पूरा करने के लिए स्टेट में पर्याप्त पास एक standby रख सकते हैं।
- आपको एक [disaster recovery](https://en.wikipedia.org/wiki/Disaster_recovery) योजना के हिस्से के रूप में एक पूरे site या region के विफल होने के प्रति लचीलापन चाहिए।
- आपके पास निर्णय के लिए एक विश्वसनीय प्राधिकार है (एक consensus भंडार, एक cloud-प्रबंधित सर्विस, या on call एक मानव)।

## कब उपयोग न करें

- component stateless है। इसके बजाय एक load balancer के पीछे कई instances चलाएँ; फ़ेलओवर करने को कुछ नहीं।
- आप पूर्व-प्रावधानित क्षमता के साथ active-active चला सकते हैं। [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) एक विफलता-समय मोड स्विच से पूरी तरह बचता है।
- आप पुराने प्राथमिक को fence नहीं कर सकते और बासी writes नहीं पहचान सकते। fencing के बिना स्वचालित फ़ेलओवर split-brain का जोखिम उठाता है; तब तक फ़ेलओवर हाथ से रखें जब तक आप कर न सकें।
- डेटा हानि अस्वीकार्य है और प्रतिकृति asynchronous है। या तो synchronous प्रतिकृति पर जाएँ या फ़ेलओवर को स्पष्ट डेटा-हानि स्वीकृति के साथ एक मानव निर्णय बनाएँ।
- “विफलता” वास्तव में भार के तहत धीमापन है। एक समान standby पर फ़ेलओवर अधिभार को स्थानांतरित करता है; [लोड शेडिंग](../लोड-शेडिंग/) या क्षमता बदलाव उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| घंटों के बजाय सेकंडों या मिनटों में सर्विस बहाल करता है | standby क्षमता का भुगतान होता है और अक्सर निष्क्रिय रहती है |
| hardware, zone, या region हानि झेलता है | झूठी पहचानें बेवजह फ़ेलओवर पैदा करती हैं, हर एक जोखिम और संभावित डेटा हानि के साथ |
| प्रबंधित डेटाबेस, DNS सर्विसों, और cluster managers द्वारा अच्छी तरह समर्थित | सावधान fencing के बिना split-brain संभव है |
| नियोजित switchovers के ज़रिए रखरखाव आसान बनाता है | asynchronous प्रतिकृति का मतलब है हाल के writes खो सकते हैं |
| अभ्यास किया और RTO और RPO के विरुद्ध मापा जा सकता है | शायद ही चलाए पथ टूटते हैं; अपरीक्षित फ़ेलओवर अक्सर ज़रूरत पर विफल होता है |

केंद्रीय तनाव गति और निश्चितता के बीच है। एक तेज़ detector outages छोटे करता है लेकिन क्षणिक झपकों पर फ़ेलओवर करता है, और हर फ़ेलओवर जोखिम ढोता है: खोए writes, ठंडे caches, फिर से जुड़ने में धीमे clients। एक सतर्क detector झूठे alarms से बचता है लेकिन वास्तविक outages खींचता है। thresholds को अपने RTO के अनुसार समायोजित करें, गति की परवाह किए बिना epochs और fencing से शुद्धता की रक्षा करें, और फ़ेलओवर का नियमित अभ्यास करें ताकि पथ काम करता ज्ञात हो। कई टीमें एक zone के भीतर पहचान और पदोन्नति स्वचालित करती हैं, जहाँ जोखिम कम है, और cross-region फ़ेलओवर को एक मानव निर्णय रखती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आशा से नहीं, tokens से fence करें।** पुरानी प्रक्रिया को मारना सर्वोत्तम प्रयास है। भंडारण परत द्वारा जाँचा एक एकदिष्ट रूप से बढ़ता epoch ही वास्तव में split-brain रोकता है। [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) देखें।
- **निर्णय के लिए एक quorum उपयोग करें।** एक नेटवर्क partition के एक तरफ़ एक अकेला monitor ख़ुशी से एक standby पदोन्नत करेगा जबकि प्राथमिक ठीक है। कई दृष्टिकोण बिंदुओं से पहचानें, और एक consensus-समर्थित भंडार के ज़रिए तय करें।
- **झूलना रोकें।** कई लगातार विफलताएँ आवश्यक करें, एक cooldown लागू करें, और स्वचालित रूप से वापस न जाएँ; failback एक नियोजित switchover है।
- **client caches का ध्यान रखें।** DNS-आधारित पुनर्निर्देशन time-to-live मानों और हमेशा के लिए पते cache करने वाले clients से सीमित है। TTLs छोटे रखें, या clients से एक registry या प्रबंधित endpoint के ज़रिए प्राथमिक खोजवाएँ।
- **standby गर्म करें।** ठंडे caches वाला एक पदोन्नत standby पूरे भार के तहत ढह सकता है। उसे कुछ read ट्रैफ़िक भेजें, या caches पहले से गर्म करें, ताकि वह तैयार हो।
- **नियमित अभ्यास करें।** नियोजित switchovers, [गेम डे](../गेम-डे/), और [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) प्रयोग चलाएँ। वास्तविक RTO और RPO मापें, डिज़ाइन दस्तावेज़ की संख्याएँ नहीं।
- **निर्णय रिकॉर्ड करें।** हर फ़ेलओवर को epoch, कारण, और मापे प्रतिकृति विलंब के साथ log करें ताकि बाद में डेटा मिलान संभव हो।

## ज्ञात उपयोग

- अमेज़न RDS Multi-AZ परिनियोजन दूसरे zone में एक synchronous standby रखते हैं और स्वचालित रूप से फ़ेलओवर करते हैं, डेटाबेस endpoint का DNS record अपडेट करते हुए।
- पैट्रोनी नेतृत्व के लिए सत्य के स्रोत के रूप में एक वितरित कॉन्फ़िगरेशन भंडार (etcd, Consul, ZooKeeper, या Kubernetes) उपयोग करके PostgreSQL उच्च उपलब्धता प्रबंधित करता है।
- रेडिस Sentinel Redis प्राथमिकों की निगरानी करता है, sentinels के एक quorum के ज़रिए विफलता पर सहमत होता है, और एक replica पदोन्नत करता है।
- अमेज़न Route 53 DNS फ़ेलओवर प्राथमिक पर health checks विफल होने पर ट्रैफ़िक को एक द्वितीयक endpoint पर route करता है।
- कीपअलाइव्ड hosts के बीच एक virtual IP पता स्थानांतरित करने के लिए VRRP (Virtual Router Redundancy Protocol, RFC 5798) उपयोग करता है।
- पेसमेकर clusters एक विफल node के संसाधन स्थानांतरित करने से पहले उसे बंद करने के लिए STONITH fencing devices उपयोग करते हैं।

## संबंधित पैटर्न

- [लीडर चुनाव](../लीडर-चुनाव/): यह तय करने का एक सुरक्षित तरीक़ा कि कौन सा node सक्रिय बनता है।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): standby का डेटा वर्तमान रखता है; इसका विलंब आपका RPO तय करता है।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): एक हटाए गए प्राथमिक से काम अस्वीकार करता है, split-brain के विरुद्ध मुख्य बचाव।
- [लीज़](../लीज़/): समय-सीमित प्राधिकार जो धारक के चुप होने पर अपने आप समाप्त होता है।
- [हार्टबीट](../हार्टबीट/): सामान्य विफलता detector जो फ़ेलओवर ट्रिगर करता है।
- [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/): active-active डिज़ाइन पसंद करता है जहाँ ग़लत होने को कोई फ़ेलओवर चरण नहीं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वे health checks जो DNS और load balancers फ़ेलओवर के लिए उपयोग करते हैं।
- [फ़ॉलबैक](../फ़ॉलबैक/): एक समतुल्य replica के बजाय अलग, घटे व्यवहार पर स्विच करता है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Failover”। <https://en.wikipedia.org/wiki/Failover>
- Microsoft, “Architecture strategies for disaster recovery”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery>
- Microsoft, “Architecture strategies for designing for redundancy”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/reliability/redundancy>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 5, “Replication” (“Handling Node Outages” देखें)। <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। leader election, generation clocks, और leases ढकती है। <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- GitHub, “October 21 post-incident analysis”, The GitHub Blog, 2018। <https://github.blog/2018-10-30-oct21-post-incident-analysis/>
- PostgreSQL दस्तावेज़ीकरण, “Failover”। <https://www.postgresql.org/docs/current/warm-standby-failover.html>
- Amazon Web Services, “Creating Amazon Route 53 health checks” (DNS फ़ेलओवर सहित), Amazon Route 53 Developer Guide। <https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover.html>
- S. Nadas (संपादक), “Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6”, RFC 5798, IETF, 2010। <https://www.rfc-editor.org/rfc/rfc5798>

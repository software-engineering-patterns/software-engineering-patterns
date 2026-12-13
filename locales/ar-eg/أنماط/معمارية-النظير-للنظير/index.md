---
title: معمارية النظير للنظير
slug: معمارية-النظير-للنظير
category: architecture
kind: pattern
summary: ابنِ نظامًا من عقد متساوية تعمل كلٌّ منها عميلًا وخادمًا معًا، وتتشارك الموارد مباشرة بعضها مع بعض بدلًا من المرور عبر خادم مركزي.
aliases:
  - معمارية النظير للنظير
  - شبكة النظير للنظير
  - P2P
  - Peer-to-Peer Architecture
  - Peer-to-peer network
tags:
  - architecture-style
  - distributed-systems
  - decentralization
  - networking
related:
  - معمارية-العميل-والخادم
  - نشر-الشائعات
  - التجزئة-المتسقة
  - النسخ-المتماثل-دون-قائد
  - نوع-البيانات-المنسوخ-الخالي-من-التعارض
  - نبضة-القلب
  - السمسار
  - متجه-الإصدارات
---
# معمارية النظير للنظير

## ملخص

في معمارية [النظير للنظير](https://en.wikipedia.org/wiki/Peer-to-peer) (P2P)، كل عقدة نظير: تستهلك الموارد من النظراء الآخرين وتوفّر لهم الموارد، فتؤدي دور العميل والخادم معًا. يجد النظراء بعضهم بعضًا، ويتبادلون البيانات مباشرة، ويُبقون النظام عاملًا بينما ينضمون ويغادرون. تنمو السعة مع المشاركة، ولا يوجد خادم مركزي يُثقل، أو يُدفع ثمنه، أو يُغلق.

## أسماء أخرى

P2P، وشبكة النظير للنظير. وتصف الشبكة المتراكبة الشبكة المنطقية التي يشكّلها النظراء فوق الشبكة المادية.

## الغرض

توزيع التخزين، وعرض النطاق، والحوسبة على مشاركين متساوين كثيرين حتى يتوسع النظام مع عدد المشاركين، ويصمد أمام فقدان أي منهم، ولا يعتمد على مالك واحد أو نقطة إخفاق وحيدة.

## المشكلة

لسلسلة بيع بالتجزئة 900 متجر، في كلٍّ منها عشرات أكشاك الدفع الذاتي وشاشات الأسعار. وكل صباح اثنين، ينشر المقر الرئيسي تحديثًا بحجم 2 جيجابايت: الفهرس الجديد، وصور المنتجات، ورقعة برمجية. ويحمّله كل جهاز من خادم تحديثات مركزي عبر اتصال الإنترنت المتواضع في كل متجر.

النتيجة متوقعة. في السادسة صباحًا تضرب نحو 10,000 جهاز خادم التحديثات معًا. فيتشبع عرض نطاق الخادم وتزحف التنزيلات. ويحمل الرابط الصاعد لكل متجر اثنتي عشرة نسخة متطابقة من ملف 2 جيجابايت نفسه، واحدة لكل كشك، فتتباطأ مدفوعات البطاقات في المتجر أثناء التحديث. وفاتورة خروج البيانات من السحابة هائلة. وحين يتعطل خادم التحديثات، لا يحصل أي متجر على التحديث إطلاقًا.

تجلس الأكشاك في المتجر على الشبكة المحلية نفسها ولديها قرص وعرض نطاق فائضان أغلب اليوم. فلو استطاع كل كشك جلب أجزاء التحديث من جيرانه، لنزّل المتجر التحديث مرة واحدة، ولخدم الخادم المركزي جزءًا من الحركة.

## السياق والقوى المؤثرة

- **الطلب يتوسع مع المشاركين.** في العميل والخادم، المزيد من العملاء يعني حمل خادم أكبر. وتريد أن يعني المزيد من المشاركين سعة أكبر بدلًا من ذلك.
- **الموارد تقع عند الحافة.** للأجهزة نفسها تخزين، وعرض نطاق، ومعالج خاملة.
- **المشاركون يأتون ويذهبون.** ينهار النظراء، وينامون، ويعيدون التشغيل، ويفقدون الاتصال. والتقلب (التبدل) طبيعي، لا استثنائي.
- **لا أحد موثوق تمامًا.** قد يكون النظير معيبًا، أو قديمًا، أو خبيثًا، فيجب أن تكون البيانات قابلة للتحقق.
- **الاكتشاف صعب دون مركز.** يجب أن يجد النظير الجديد غيره دون خادم معروف، أو بخادم أدنى فقط.
- **الشبكات تعترض الطريق.** تحجب الجدران النارية وأجهزة NAT (ترجمة عناوين الشبكة) الاتصالات الواردة، التي يحتاجها النظراء.
- **الاتساق أصعب.** دون سلطة واحدة، قد يختلف النظراء حول الحالة الحالية.

## الحل

امنح كل عقدة البرمجيات نفسها والمسؤوليات نفسها. فكل نظير:

- **يوفّر** موردًا ما للنظراء الآخرين: أجزاء ملفات، أو مساحة تخزين، أو عرض نطاق للترحيل، أو حوسبة.
- **يستهلك** الموارد من النظراء الآخرين حين يحتاجها.
- **يحتفظ بعرض جزئي** للشبكة: قائمة ببعض النظراء الآخرين، تُحدَّث بينما يأتي النظراء ويذهبون. ولا يحتاج أي نظير إلى معرفة الجميع.
- **يحدد مواقع الموارد** عبر الشبكة المتراكبة، إما بسؤال الجيران أو باستخدام مخطط بحث منظم.
- **يتحقق** مما يستقبله، عادةً بتجزئات تشفيرية، لأنه لا يستطيع الوثوق بالمرسل.

تصف RFC 5694 نظام P2P بأنه نظام تقدّم فيه العناصر التي تتشارك الموارد خدمات بعضها لبعض وتطلبها بعضها من بعض. وضمن ذلك التعريف الواسع، تختلف التصاميم في كيفية إيجاد الأشياء:

- **الشبكات المتراكبة غير المنظمة** تصل النظراء بشكل عشوائي تقريبًا. وتغمر عمليات البحث الجيران أو تمشي عشوائيًا عبرهم، كما فعل [Gnutella](https://en.wikipedia.org/wiki/Gnutella) المبكر. بسيطة ومتينة أمام التبدل، لكن عمليات البحث مكلفة وغير مضمونة النجاح.
- **الشبكات المتراكبة المنظمة** ترتب النظراء بحيث يكون لكل مفتاح موطن حتمي، عادةً عبر [جدول تجزئة موزع](https://en.wikipedia.org/wiki/Distributed_hash_table) (DHT) مثل Chord أو [Kademlia](https://en.wikipedia.org/wiki/Kademlia). ويُوجد أي مفتاح في عدد لوغاريتمي من القفزات.
- **التصاميم الهجينة** تُبقي عنصرًا مركزيًا صغيرًا لمهمة واحدة (الفهرسة، أو الإقلاع، أو التنسيق) وتؤدي الرفع الثقيل من نظير إلى نظير. كان لـNapster فهرس مركزي مع عمليات نقل من نظير إلى نظير؛ ويستخدم BitTorrent المتتبعات أو DHT لإيجاد النظراء، ثم يتبادل أجزاء الملفات مباشرة.

الفرق المعرِّف عن [معمارية العميل والخادم](../معمارية-العميل-والخادم/) التماثل. فالخادم لا يطلب شيئًا من العميل أبدًا؛ أما النظير فيطلب روتينيًا من النظير نفسه الذي خدمه قبل لحظة. ويختلف أيضًا عن [السمسار](../السمسار/)، حيث يوجّه وسيط كل طلب: يتحدث النظراء مباشرة بمجرد أن يجد بعضهم بعضًا.

## البنية

```mermaid
flowchart LR
    HQ[(Origin seed<br/>HQ update server)]
    subgraph store214 [Store 214 LAN]
      K1[Kiosk 1]
      K2[Kiosk 2]
      K3[Kiosk 3]
      K4[Kiosk 4]
    end
    HQ -. a few pieces .-> K1
    HQ -. a few pieces .-> K3
    K1 <--> K2
    K1 <--> K3
    K2 <--> K4
    K3 <--> K4
    K2 <--> K3
```

يتعلم كل كشك أولًا بيان التحديث: قائمة بالأجزاء وتجزئاتها. ويسأل جيرانه أي الأجزاء يحملون، ويجلب الأجزاء الناقصة من أي جار يملكها، ويتحقق من كل جزء مقابل البيان. وما إن يحمل كشك جزءًا، يخدمه للآخرين. ولا يحتاج البذر الأصلي إلا إلى إرسال كل جزء إلى المتجر مرة واحدة تقريبًا؛ وبعد ذلك تغذي أكشاك المتجر بعضها بعضًا. وكل رابط باتجاهين: كل كشك يرفع وينزّل معًا.

## مثال

يتشارك نظير TypeScript هذا تحديثًا مقسومًا إلى أجزاء ثابتة الحجم. ونقل الشبكة مجرد خلف واجهة حتى يعمل المثال في الذاكرة؛ وفي بيئة الإنتاج سيجلس على TCP، أو QUIC، أو قنوات بيانات WebRTC. والبيان، الذي يسرد تجزئات الأجزاء، يأتي من المقر الرئيسي وهو مرساة الثقة: النظراء غير موثوقين، والأجزاء يُتحقق منها.

```typescript
import { createHash } from "node:crypto";

export interface Manifest {
  updateId: string;
  pieceSize: number;
  pieceHashes: string[]; // SHA-256, hex
}

export interface PeerTransport {
  /** Ask a peer which piece indexes it holds. */
  havePieces(peerId: string, updateId: string): Promise<number[]>;
  /** Ask a peer for one piece. Resolves undefined if the peer does not have it. */
  fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined>;
}

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

export class UpdatePeer {
  private readonly pieces = new Map<number, Uint8Array>();
  private readonly neighbors = new Set<string>();

  constructor(public readonly id: string, private readonly manifest: Manifest, private readonly transport: PeerTransport) {}

  // ---- server role: answer other peers ----
  servedPieceIndexes(updateId: string): number[] {
    return updateId === this.manifest.updateId ? [...this.pieces.keys()] : [];
  }

  servePiece(updateId: string, index: number): Uint8Array | undefined {
    return updateId === this.manifest.updateId ? this.pieces.get(index) : undefined;
  }

  // ---- membership: partial view of the network ----
  addNeighbor(peerId: string): void {
    if (peerId !== this.id) this.neighbors.add(peerId);
  }

  removeNeighbor(peerId: string): void {
    this.neighbors.delete(peerId);
  }

  // ---- client role: fetch what we are missing ----
  get isComplete(): boolean {
    return this.pieces.size === this.manifest.pieceHashes.length;
  }

  acceptPiece(index: number, data: Uint8Array): boolean {
    if (sha256(data) !== this.manifest.pieceHashes[index]) return false; // corrupt or malicious
    this.pieces.set(index, data);
    return true;
  }

  async syncRound(): Promise<number> {
    const { updateId } = this.manifest;
    const holders = new Map<number, string[]>();

    for (const peer of this.neighbors) {
      try {
        for (const index of await this.transport.havePieces(peer, updateId)) {
          if (!this.pieces.has(index)) holders.set(index, [...(holders.get(index) ?? []), peer]);
        }
      } catch {
        this.removeNeighbor(peer); // unreachable peers drop out of our view
      }
    }

    // Rarest first: pieces held by few peers are the ones most at risk of disappearing.
    const wanted = [...holders.entries()].sort((a, b) => a[1].length - b[1].length);
    let fetched = 0;
    for (const [index, peers] of wanted) {
      const source = peers[Math.floor(Math.random() * peers.length)]!;
      const data = await this.transport.fetchPiece(source, updateId, index).catch(() => undefined);
      if (data && this.acceptPiece(index, data)) fetched++;
    }
    return fetched;
  }

  assemble(): Uint8Array {
    if (!this.isComplete) throw new Error(`${this.id} is missing pieces`);
    const ordered = this.manifest.pieceHashes.map((_, i) => this.pieces.get(i)!);
    const out = new Uint8Array(ordered.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const piece of ordered) { out.set(piece, offset); offset += piece.length; }
    return out;
  }
}
```

الاستخدام: نقل في الذاكرة يصل أربعة أكشاك في متجر واحد. يبذر المقر الرئيسي جزأين لكلٍّ من كشكين؛ وتكمل الأكشاك الباقي فيما بينها.

```typescript
class InMemoryTransport implements PeerTransport {
  readonly peers = new Map<string, UpdatePeer>();
  async havePieces(peerId: string, updateId: string): Promise<number[]> {
    const peer = this.peers.get(peerId);
    if (!peer) throw new Error(`unreachable: ${peerId}`);
    return peer.servedPieceIndexes(updateId);
  }
  async fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined> {
    return this.peers.get(peerId)?.servePiece(updateId, index);
  }
}

// Headquarters builds the update and its manifest.
const update = new TextEncoder().encode("catalog-2026-w50|prices|images|kiosk-patch-4.2.1".repeat(1_000));
const pieceSize = 8_192;
const rawPieces: Uint8Array[] = [];
for (let o = 0; o < update.length; o += pieceSize) rawPieces.push(update.slice(o, o + pieceSize));
const manifest: Manifest = { updateId: "2026-w50", pieceSize, pieceHashes: rawPieces.map(sha256) };

const transport = new InMemoryTransport();
const kiosks = ["k1", "k2", "k3", "k4"].map((id) => new UpdatePeer(id, manifest, transport));
for (const k of kiosks) {
  transport.peers.set(k.id, k);
  for (const other of kiosks) k.addNeighbor(other.id);
}

// The origin seeds each piece into the store once, split between two kiosks.
rawPieces.forEach((piece, i) => kiosks[i % 2 === 0 ? 0 : 2]!.acceptPiece(i, piece));

let rounds = 0;
while (!kiosks.every((k) => k.isComplete) && rounds < 10) {
  rounds++;
  await Promise.all(kiosks.map((k) => k.syncRound()));
}
console.log(`all kiosks complete after ${rounds} rounds:`, kiosks.every((k) => k.isComplete));
console.log("bytes match:", sha256(kiosks[3]!.assemble()) === sha256(update));
```

أرسل المصدر كل جزء مرة واحدة؛ وحمل الرابط الصاعد للمتجر نسخة واحدة من التحديث بدلًا من اثنتي عشرة. وثلاثة تفاصيل تجعل هذا تصميم P2P حقيقيًا لا لعبة. يشغّل كل نظير الشيفرة نفسها ويؤدي الدورين معًا. ويتحقق النظراء من كل جزء مقابل البيان، فلا يستطيع كشك تالف أو معادٍ تسميم الآخرين. ويسقط الجيران غير القابلين للوصول بصمت من العرض، فيُضعف التبدل النظام تدريجيًا بدلًا من كسره. وسيضيف نظام إنتاج [نشر الشائعات](../نشر-الشائعات/) للعضوية، حتى تتعرف الأكشاك بعضها على بعض دون الشبكة الكاملة المثبتة في الشيفرة هنا.

## متى تستخدمه

- حين يكون الطلب على المحتوى نفسه متقطعًا وواسع الانتشار، وتريد أن تنمو السعة مع عدد المستهلكين: تحديثات البرمجيات، وتوزيع الوسائط، ومشاركة مجموعات البيانات الكبيرة.
- حين يكون للمشاركين موارد فائضة عند الحافة ويمكن لبعضهم الوصول إلى بعض.
- حين ينبغي ألا يملك أي طرف واحد النظام، أو يتحكم فيه، أو يستطيع إغلاقه، مثل دفاتر الأستاذ اللامركزية أو النشر المقاوم للرقابة.
- حين يهم زمن الاستجابة المنخفض بين المشاركين المتقاربين أكثر من رحلة ذهاب وإياب إلى خادم مركزي: المكالمات الصوتية والمرئية، وجلسات اللعب الجماعي، والتعاون المحلي.
- حين يجب أن يواصل النظام العمل حين تكون أي عقدة منفردة، بما فيها المصدر الأصلي، غير متصلة.

## متى لا تستخدمه

- حين تحتاج إلى إجابة واحدة موثوقة، أو اتساق صارم، أو معاملات على بيانات مشتركة. فخادم مركزي بنسخ متماثل، كما في [معمارية العميل والخادم](../معمارية-العميل-والخادم/)، أبسط بكثير.
- حين يكون المشاركون قليلين، ومستقرين، وجيدي التجهيز. فالخادم يتعامل مع ذلك الحمل بسهولة.
- حين يجب أن تتحكم بالضبط في من يرى أي بيانات وتدقق كل وصول. فالبيانات تنتشر إلى نظراء لم تخترهم.
- حين تعمل الأجهزة بالبطارية أو على اتصالات محسوبة بالاستهلاك، وسيعترض المستخدمون على استخدام مواردهم لصالح غيرهم.
- حين لا يستطيع فريقك تحمّل تصحيح نظام حالته موزعة على آلاف الآلات التي لا يشغّلها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنمو السعة مع عدد المشاركين | يضيف الاكتشاف، والتوجيه، واجتياز NAT تعقيدًا كبيرًا |
| لا نقطة إخفاق أو تحكم وحيدة | لا سلطة واحدة، فالاتساق ضعيف أو مكلف |
| يستخدم الموارد الخاملة عند الحافة، فيخفض الكلف المركزية | الأمن أصعب: قد يكذب النظراء، أو يتطفلون، أو يُغرقون (هجمات Sybil) |
| يصمد أمام التبدل وفقدان المصدر الأصلي | الأداء متفاوت وصعب التنبؤ |
| مسارات قصيرة بين النظراء المتقاربين | صعب المراقبة، والتصحيح، والترقية، والحوكمة |
| مقاوم للإغلاق والرقابة | تعرّض قانوني وتعرّض للخصوصية للمشاركين الذين يرحّلون البيانات |

التوتر المحوري بين اللامركزية والتحكم. فإزالة الخادم تزيل عنق الزجاجة، ونقطة الإخفاق الوحيدة، ومركز الكلفة، وتزيل أيضًا المكان الوحيد الذي كنت تستطيع فيه فرض القواعد، ورؤية كل شيء، وإصلاح الأشياء. وتستقر أنظمة ناجحة كثيرة على هجين: عنصر مركزي رقيق للثقة (البيانات الموقعة، والهوية، والإقلاع) ونظراء للعمل الكثيف. اسأل أي مهمة تحتاج حقًا إلى مركز وأبقِ تلك وحدها.

## ملاحظات التنفيذ

- **ارسُ الثقة خارج النظراء.** وقّع البيانات أو استخدم معرّفات معنونة بالمحتوى (التجزئة هي الاسم) حتى يستطيع أي نظير التحقق من البيانات من أي نظير آخر.
- **خطّط لـNAT والجدران النارية.** استخدم تقنية [اجتياز NAT](https://en.wikipedia.org/wiki/NAT_traversal) قياسية مثل ICE (إنشاء الاتصال التفاعلي، RFC 8445)، ووفّر مرحّلات للنظراء الذين لا يستطيعون الاتصال مباشرة.
- **أقلع بطريقة ما.** يحتاج النظير الجديد إلى عنوان واحد على الأقل للبدء: قائمة عقد بذر، أو متتبع، أو اكتشاف على الشبكة المحلية، أو اسم DNS.
- **اكتشف المغادرات.** استخدم [نبضة القلب](../نبضة-القلب/) أو الطرد عند فشل الطلبات حتى يغادر النظراء الموتى العرض.
- **ضع البيانات حتميًا حين تحتاج إلى عمليات بحث.** تسند [التجزئة المتسقة](../التجزئة-المتسقة/)، أساس جداول التجزئة الموزعة، كل مفتاح إلى نظراء قريبين وتحد إعادة الخلط حين ينضم النظراء أو يغادرون.
- **توقّع التعارضات حين يكتب النظراء.** للبيانات المشتركة القابلة للتغيير، استخدم [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/) مع [متجه الإصدارات](../متجه-الإصدارات/) لاكتشاف التحديثات المتزامنة، أو [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/) لدمجها تلقائيًا.
- **ثبّط التطفل.** يكافئ خنق «واحدة بواحدة» في BitTorrent النظراء الذين يرفعون؛ ودون حافز ما، لا يستهلك نظراء كثيرون إلا.
- **اختبر مع التبدل.** حاكِ نظراء ينضمون، ويغادرون، ويكذبون بأعداد كبيرة؛ فالصحة تحت شبكة مستقرة لا تثبت إلا القليل.

## استخدامات معروفة

- يوزّع BitTorrent الملفات بتبادل الأجزاء بين النظراء، مع متتبعات أو DHT قائم على Kademlia للاكتشاف.
- يخزّن IPFS (نظام الملفات بين الكواكب) البيانات المعنونة بالمحتوى ويسترجعها عبر النظراء باستخدام DHT.
- تنشر Bitcoin وكثير من سلاسل الكتل الأخرى المعاملات والكتل عبر شبكة نظير للنظير بلا خادم مركزي.
- يتيح WebRTC للمتصفحات تبادل الصوت، والفيديو، والبيانات مباشرة، مستخدمًا الخوادم للإشارة والترحيل عند الحاجة فقط.
- يستطيع Windows Delivery Optimization جلب تحديثات Windows من حواسيب أخرى على الشبكة المحلية أو الإنترنت.
- يستخدم Dynamo من Amazon وApache Cassandra عقد تخزين متماثلة شبيهة بالنظراء بعضوية قائمة على الشائعات.

## أنماط ذات صلة

- [معمارية العميل والخادم](../معمارية-العميل-والخادم/): البديل اللامتماثل بسلطة مركزية؛ وتستعير أغلب أنظمة P2P قليلًا منه للإقلاع أو الثقة.
- [نشر الشائعات](../نشر-الشائعات/): كيف ينشر النظراء العضوية والحالة دون سجل مركزي.
- [التجزئة المتسقة](../التجزئة-المتسقة/): مخطط الوضع وراء جداول التجزئة الموزعة.
- [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/): نسخ متماثل على طريقة النظراء حيث تقبل أي عقدة الكتابات.
- [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/): أنواع بيانات يستطيع النظراء تحديثها باستقلال ودمجها دون تنسيق.
- [متجه الإصدارات](../متجه-الإصدارات/): يتتبع السببية بين التحديثات المجراة على نظراء مختلفين.
- [نبضة القلب](../نبضة-القلب/): يكتشف النظراء الذين غادروا أو أخفقوا.
- [السمسار](../السمسار/): يوجّه كل طلب عبر وسيط، بينما يتحدث النظراء مباشرة بمجرد أن يجد بعضهم بعضًا.

## المراجع وقراءات إضافية

- G. Camarillo (محرر) ومجلس IAB، «Peer-to-Peer (P2P) Architecture: Definition, Taxonomies, Examples, and Applicability»، RFC 5694، IETF، 2009. <https://www.rfc-editor.org/rfc/rfc5694>
- Petar Maymounkov وDavid Mazières، «Kademlia: A Peer-to-peer Information System Based on the XOR Metric»، International Workshop on Peer-to-Peer Systems (IPTPS)، 2002. <https://pdos.csail.mit.edu/~petar/papers/maymounkov-kademlia-lncs.pdf>
- Ion Stoica وRobert Morris وDavid Karger وM. Frans Kaashoek وHari Balakrishnan، «Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications»، ACM SIGCOMM، 2001. <https://doi.org/10.1145/383059.383071>
- Bram Cohen، «The BitTorrent Protocol Specification»، BEP 3. <https://www.bittorrent.org/beps/bep_0003.html>
- Satoshi Nakamoto، «Bitcoin: A Peer-to-Peer Electronic Cash System»، 2008. <https://bitcoin.org/bitcoin.pdf>
- A. Keranen وC. Holmberg وJ. Rosenberg، «Interactive Connectivity Establishment (ICE): A Protocol for Network Address Translator (NAT) Traversal»، RFC 8445، IETF، 2018. <https://www.rfc-editor.org/rfc/rfc8445>
- Andrew S. Tanenbaum وMaarten van Steen، *Distributed Systems: Principles and Paradigms*، الطبعة الثانية، Pearson Prentice Hall، 2007. يتناول الفصل 2 معماريات النظير للنظير المنظمة وغير المنظمة والهجينة.
- ويكيبيديا، «Peer-to-peer». <https://en.wikipedia.org/wiki/Peer-to-peer>

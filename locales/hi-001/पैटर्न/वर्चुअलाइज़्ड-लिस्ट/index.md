---
title: वर्चुअलाइज़्ड लिस्ट
slug: वर्चुअलाइज़्ड-लिस्ट
category: user-interface
kind: pattern
summary: एक लंबी सूची की केवल उन पंक्तियों को render करें जो viewport में या उसके पास हैं, और उपयोगकर्ता के scroll करने पर उन्हें फिर से उपयोग करें, ताकि सूची की लागत item गिनती के बजाय window आकार पर निर्भर हो।
aliases:
  - वर्चुअलाइज़्ड लिस्ट
  - आभासी सूची
  - सूची वर्चुअलाइज़ेशन
  - विंडोइंग
  - वर्चुअल स्क्रॉलिंग
  - Virtualized List
  - List Virtualization
  - Windowing
  - Virtual Scrolling
tags:
  - performance
  - rendering
  - dom
  - frontend
related:
  - पेजिनेशन
  - लेज़ी-लोड
  - फ़्लाईवेट
  - ऑब्जेक्ट-पूल
  - स्केलेटन-स्क्रीन
  - डिबाउंस-और-थ्रॉटल
  - मेमोइज़ेशन
---
# वर्चुअलाइज़्ड लिस्ट

## सारांश

एक virtualized list पूरे डेटा सेट को memory में रखती है लेकिन interface elements केवल उन मुट्ठी भर पंक्तियों के लिए बनाती है जिन्हें उपयोगकर्ता वर्तमान में देख सकता है, साथ में एक छोटा buffer। एक spacer scroll container को इसकी पूरी ऊँचाई देता है, इसलिए scrollbar ऐसे व्यवहार करता है जैसे हर पंक्ति मौजूद हो, और जैसे-जैसे उपयोगकर्ता scroll करता है, वही कुछ पंक्ति elements फिर से स्थित किए जाते हैं और नए डेटा से भरे जाते हैं। 100,000 items की एक सूची को render करने में लगभग उतना ही लगता है जितना 30 की सूची में।

## अन्य नाम

सूची वर्चुअलाइज़ेशन (List virtualization), विंडोइंग (रिएक्ट-विंडो लाइब्रेरी द्वारा उपयोग किया शब्द), वर्चुअल स्क्रॉलिंग, और, नेटिव टूलकिट में, सेल का पुनः उपयोग या रीसाइक्लिंग (जैसे एंड्रॉइड के `RecyclerView` और आईओएस के `UITableView` में)।

## उद्देश्य

एक लंबे, scroll करने योग्य संग्रह की rendering लागत को संग्रह के आकार के बजाय दृश्य के अनुपात में बनाएँ, scrolling को सहज, memory को सीमित, और पहले render को तेज़ रखते हुए।

## समस्या

एक गोदाम टीम अपनी inventory ब्राउज़ करने के लिए एक web app उपयोग करती है: 48,000 stock-keeping units (SKUs), हर एक code, नाम, bin स्थान, और हाथ में गिनती वाली एक पंक्ति। पहला संस्करण पूरा catalog fetch करता है (कुछ megabytes JSON, office network पर स्वीकार्य) और प्रति SKU एक table पंक्ति render करता है।

पृष्ठ को उपयोग योग्य बनने में आठ सेकंड लगते हैं। scrolling अटकती है। filter box में टाइप करना हर keystroke पर tab को एक सेकंड के लिए जमा देता है, क्योंकि हर बदलाव 48,000 पंक्तियाँ फिर से बनाता है। गोदाम के फ़र्श पर उपयोग की जाने वाली कम-श्रेणी tablets पर memory एक gigabyte से ऊपर रहती है, और वे tablets कभी-कभी tab को crash करती हैं।

डेटा समस्या नहीं; 48,000 छोटे objects सस्ते हैं। [Document Object Model](https://en.wikipedia.org/wiki/Document_Object_Model) (DOM) समस्या है। हर पंक्ति मुट्ठी भर elements है, हर element memory, style गणना, और layout लेता है, और browser को हर बदलाव पर उन सब पर विचार करना होता है। पृष्ठ audit उपकरण Lighthouse लगभग 1,400 से अधिक elements वाले पृष्ठों के बारे में चेतावनी देता है; इस पृष्ठ में लगभग 250,000 हैं। फिर भी tablet screen एक समय में केवल 20 पंक्तियाँ दिखाती है।

## संदर्भ और प्रभावी कारक

- **डेटा सेट बड़ा है और निरंतर महसूस होना चाहिए।** उपयोगकर्ता scroll, scan, और कूदते हैं; वे 480 बार “अगला पृष्ठ” click नहीं करना चाहते।
- **DOM nodes महँगे हैं।** निर्माण, style, layout, paint, और memory सभी node गिनती के साथ बढ़ते हैं।
- **scrolling सहज रहनी चाहिए।** scroll handlers में किया काम 60 Hz display के 16-millisecond frame बजट से प्रतिस्पर्धा करता है।
- **native browser सुविधाएँ वास्तविक elements मानती हैं।** find-in-page, पंक्तियों में पाठ चयन, anchor links, और screen reader navigation केवल वही देखते हैं जो DOM में है।
- **पंक्ति ऊँचाइयाँ भिन्न हो सकती हैं।** स्थिर ऊँचाइयाँ अंकगणित को तुच्छ बनाती हैं; परिवर्ती ऊँचाइयों को माप और अनुमान चाहिए।
- **Accessibility।** सहायक तकनीक को सूची का वास्तविक आकार और हर पंक्ति की स्थिति जाननी होती है, भले ही अधिकांश पंक्तियाँ मौजूद न हों।

## समाधान

दृश्य क्षेत्र को डेटा पर सरकती एक window के रूप में मानें। हर scroll या resize पर, गणना करें कि कौन से item indexes viewport को काटते हैं, तेज़ scrolling को कवर करने के लिए ऊपर और नीचे overscan की कुछ पंक्तियाँ जोड़ें, और केवल उन्हें render करें। scroll container के अंदर एक लंबा, ख़ाली spacer element सभी पंक्तियों की कुल ऊँचाई के आकार का होता है, इसलिए scrollbar की लंबाई और स्थिति सच्ची रहती है। render की गई पंक्तियाँ निरपेक्ष रूप से (आमतौर पर एक CSS `transform` के साथ) उस offset पर स्थित होती हैं जहाँ वे होतीं अगर हर पंक्ति मौजूद होती।

प्रतिभागी हैं:

- **Scroll container**: एक स्थिर-ऊँचाई element जो scroll करता है; इसका `scrollTop` और ऊँचाई window परिभाषित करते हैं।
- **Spacer**: सूची की कुल ऊँचाई वाला एक ख़ाली element, ताकि container सही दूरी scroll करे।
- **Range calculator**: scroll offset और viewport ऊँचाई को एक start और end index पर map करता है। स्थिर पंक्ति ऊँचाइयों के साथ यह भाग है; परिवर्ती ऊँचाइयों के साथ यह cached मापों और संचयी offsets पर एक [binary search](https://en.wikipedia.org/wiki/Binary_search) उपयोग करता है।
- **Row pool**: पंक्ति elements का एक छोटा सेट जो range में जो भी items हों उनके लिए फिर से उपयोग होता है, [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/) की भावना में।
- **Row renderer**: एक पंक्ति element को एक item के डेटा से भरता है।

यह [पेजिनेशन](../पेजिनेशन/) से भिन्न है, जो डेटा को पृष्ठों में बाँटता है जिनसे उपयोगकर्ता गुज़रता है, और infinite scroll से, [लेज़ी लोड](../लेज़ी-लोड/) का एक रूप जो अंत के पास आने पर और items जोड़ता है लेकिन हर लोड हुआ item DOM में रखता है। दोनों अच्छी तरह मिलते हैं: पृष्ठ आलस्य से fetch करें, उन्हें virtually render करें।

## संरचना

```mermaid
flowchart TB
    Data["Items in memory (48,000)"] --> Range
    Scroll["scroll / resize events"] --> Frame["requestAnimationFrame"]
    Frame --> Range["Range calculator: start..end + overscan"]
    Range --> Pool["Row pool (about 30 elements)"]
    Pool --> Render["Row renderer fills and positions rows"]
    Render --> Container
    subgraph Container["Scroll container (fixed height)"]
        Spacer["Spacer: height = count x rowHeight"]
    end
```

scroll और resize events को प्रति animation frame अधिकतम एक अद्यतन में मिलाया जाता है। range calculator scroll offset को indexes के एक टुकड़े में बदलता है। pool तभी बढ़ता है जब window को इसके पास से अधिक पंक्तियाँ चाहिए, जो startup पर या resize पर एक बार होता है। renderer हर pooled पंक्ति को एक item और एक ऊर्ध्वाधर offset निर्धारित करता है, उस spacer के अंदर जो scroll ज्यामिति को ईमानदार रखता है।

## उदाहरण

यह framework-मुक्त कार्यान्वयन स्थिर-ऊँचाई पंक्तियों को संभालता है, जो tables, logs, और अधिकांश admin सूचियों को कवर करता है। यह [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) के साथ scroll events मिलाता है, एक `ResizeObserver` से container आकार देखता है, पंक्ति elements फिर से उपयोग करता है, और सूची का वास्तविक आकार सहायक तकनीक को उजागर करता है।

```typescript
export interface VirtualListOptions<T> {
  container: HTMLElement; // must have a fixed height set in CSS
  items: readonly T[];
  rowHeight: number;
  overscan?: number;
  label: string;
  renderRow: (row: HTMLElement, item: T, index: number) => void;
}

export class VirtualList<T> {
  private readonly spacer = document.createElement("div");
  private readonly pool: HTMLElement[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly overscan: number;
  private items: readonly T[] = [];
  private viewportHeight: number;
  private frame = 0;

  constructor(private readonly options: VirtualListOptions<T>) {
    const { container } = options;
    this.overscan = options.overscan ?? 6;
    this.viewportHeight = container.clientHeight;

    container.style.overflowY = "auto";
    container.setAttribute("role", "list");
    container.setAttribute("aria-label", options.label);
    this.spacer.style.position = "relative";
    container.replaceChildren(this.spacer);

    container.addEventListener("scroll", this.schedule, { passive: true });
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      this.viewportHeight = entry.contentRect.height;
      this.schedule();
    });
    this.resizeObserver.observe(container);
    this.setItems(options.items);
  }

  setItems(items: readonly T[]): void {
    this.items = items;
    this.spacer.style.height = `${items.length * this.options.rowHeight}px`;
    for (const row of this.pool) delete row.dataset.index; // force refill
    this.render();
  }

  scrollToIndex(index: number): void {
    this.options.container.scrollTop = index * this.options.rowHeight;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.options.container.removeEventListener("scroll", this.schedule);
    this.resizeObserver.disconnect();
  }

  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  };

  private range(): { start: number; end: number } {
    const { rowHeight } = this.options;
    const scrollTop = this.options.container.scrollTop;
    const first = Math.floor(scrollTop / rowHeight);
    const visible = Math.ceil(this.viewportHeight / rowHeight);
    return {
      start: Math.max(0, first - this.overscan),
      end: Math.min(this.items.length, first + visible + this.overscan),
    };
  }

  private render(): void {
    const { start, end } = this.range();
    const { rowHeight, renderRow } = this.options;

    while (this.pool.length < end - start) {
      const row = document.createElement("div");
      row.setAttribute("role", "listitem");
      row.style.cssText = `position:absolute;left:0;right:0;height:${rowHeight}px;`;
      this.spacer.append(row);
      this.pool.push(row);
    }

    this.pool.forEach((row, slot) => {
      const index = start + slot;
      if (index >= end) {
        row.hidden = true;
        delete row.dataset.index;
        return;
      }
      row.hidden = false;
      row.style.transform = `translateY(${index * rowHeight}px)`;
      row.setAttribute("aria-posinset", String(index + 1));
      row.setAttribute("aria-setsize", String(this.items.length));
      if (row.dataset.index !== String(index)) {
        renderRow(row, this.items[index] as T, index);
        row.dataset.index = String(index);
      }
    });
  }
}
```

यहाँ यह inventory screen में है। filter मिलते items की फिर से गणना करता है (सस्ता, क्योंकि यह सादा डेटा है) और उन्हें सूची को सौंपता है, जो केवल दृश्य पंक्तियाँ फिर से render करती है। filter इनपुट debounced है ताकि तेज़ टाइपिंग हर keystroke पर फिर से filter न करे।

```typescript
interface Sku {
  code: string;
  name: string;
  bin: string;
  onHand: number;
}

function renderSkuRow(row: HTMLElement, sku: Sku): void {
  row.className = sku.onHand === 0 ? "sku-row sku-row--empty" : "sku-row";
  row.replaceChildren(
    ...[sku.code, sku.name, sku.bin, String(sku.onHand)].map((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      return cell;
    }),
  );
}

async function mountInventory(): Promise<void> {
  const container = document.querySelector<HTMLElement>("#inventory");
  const filter = document.querySelector<HTMLInputElement>("#sku-filter");
  if (!container || !filter) throw new Error("inventory markup missing");

  const response = await fetch("/api/inventory/skus");
  const all = (await response.json()) as Sku[];

  const list = new VirtualList<Sku>({
    container,
    items: all,
    rowHeight: 36,
    label: "Inventory",
    renderRow: renderSkuRow,
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  filter.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const query = filter.value.trim().toLowerCase();
      const matches = query
        ? all.filter((s) => s.code.toLowerCase().includes(query) || s.name.toLowerCase().includes(query))
        : all;
      list.setItems(matches);
      list.scrollToIndex(0);
    }, 200);
  });
}

void mountInventory();
```

एक 720-pixel viewport और 36-pixel पंक्तियों के साथ, सूची लगभग 32 पंक्ति elements जीवित रखती है (20 दृश्य और हर तरफ़ 6 overscan) चाहे 48,000 मिलान हों या 12।

## कब उपयोग करें

- एक scroll करने योग्य सूची, table, grid, या log में सैकड़ों से लाखों items हैं, और उन सबको render करना मापने योग्य रूप से धीमा या memory-भूखा है।
- उपयोगकर्ताओं को अलग-अलग पृष्ठों के बजाय निरंतर scrolling और तेज़ छलाँगें चाहिए।
- पंक्तियाँ एकसमान हैं या उनकी ऊँचाइयों का अच्छा अनुमान लगाया जा सकता है: tables, chat इतिहास, file browsers, logs, spreadsheets।
- आप कम-श्रेणी devices को लक्षित करते हैं जहाँ DOM आकार सीधे सीमित करता है कि क्या उपयोग योग्य है।
- सूची बार-बार अद्यतन होती है (live मूल्य, streaming logs), इसलिए हर बदलाव पर सब कुछ फिर से render करना एक विकल्प नहीं।

## कब उपयोग न करें

- सूची छोटी है (कुछ सौ सरल पंक्तियाँ)। आधुनिक browsers उसे ठीक संभालते हैं, और virtualization केवल जटिलता जोड़ता है।
- उपयोगकर्ता find-in-page, printing, या पूरी सूची में पाठ चुनने पर निर्भर हैं। off-screen पंक्तियाँ मौजूद नहीं, इसलिए browser उन्हें खोज, print, या चुन नहीं सकता।
- सामग्री ज़्यादातर स्थिर गद्य या एक दस्तावेज़ है जिसे search engines को index करना होगा। [पेजिनेशन](../पेजिनेशन/) या server-rendered पृष्ठ उपयोग करें।
- पंक्तियों की बेतहाशा भिन्न, सामग्री-निर्भर ऊँचाइयाँ हैं जिनका अनुमान नहीं लगाया जा सकता, और scroll स्थिति सटीकता मायने रखती है। पहले CSS `content-visibility: auto` पर विचार करें, जो off-screen सामग्री के लिए rendering काम छोड़ता है जबकि इसे DOM में रखता है।
- वास्तविक अड़चन डेटा fetch करना है, इसे render करना नहीं। इसके बजाय paging या [लेज़ी लोड](../लेज़ी-लोड/) से डेटा loading ठीक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| render और अद्यतन लागत viewport आकार पर निर्भर है, item गिनती पर नहीं | find-in-page, printing, और पंक्तियों में पाठ चयन टूटते हैं |
| तेज़ पहला render और सीमित memory | परिवर्ती पंक्ति ऊँचाइयों को माप, अनुमान, और scroll सुधार चाहिए |
| बहुत बड़े डेटा सेटों में सहज scrolling | तेज़ scrolling पंक्तियों के render होने से पहले संक्षेप में ख़ाली क्षेत्र दिखा सकती है |
| live, बार-बार बदलते डेटा के साथ काम करता है | accessibility को स्पष्ट काम चाहिए (सेट आकार, स्थिति, focus प्रबंधन) |
| आलसी डेटा fetching के साथ स्वाभाविक रूप से जुड़ता है | पंक्तियाँ recycle होने पर पंक्ति state (focus, इनपुट मान, animations) खो जाती है |

केंद्रीय तनाव rendering लागत और browser के अंतर्निहित व्यवहार के बीच है। browser आपको find, चयन, accessibility, focus, और anchor links मुफ़्त में देता है, जब तक हर element मौजूद है। virtualization अधिकांश elements हटाकर प्रदर्शन ख़रीदता है, और हर अंतर्निहित व्यवहार जो उन पर निर्भर था अब फिर से बनाना या छोड़ना पड़ता है। तब virtualize करें जब संख्याएँ आपको मजबूर करें, और जब करें, तो स्पष्ट रूप से तय करें कि उनमें से कौन से व्यवहार आप फिर से लागू करेंगे (कम से कम keyboard navigation और screen reader स्थितियाँ) और कौन से खोना स्वीकार करेंगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **scroll काम को animation frames में मिलाएँ।** प्रति frame एक बार `scrollTop` पढ़ना और transforms लिखना scrolling को सहज रखता है; हर scroll event पर ऐसा करना काम बर्बाद करता है। यह frame द्वारा throttling है, जैसा [डिबाउंस और थ्रॉटल](../डिबाउंस-और-थ्रॉटल/) में वर्णित है।
- **परिवर्ती ऊँचाइयाँ।** एक default ऊँचाई का अनुमान लगाएँ, पंक्तियों के render होने के बाद उन्हें मापें (प्रति पंक्ति एक `ResizeObserver` काम करता है), मापी ऊँचाइयाँ संग्रहीत करें, और संचयी offsets बनाए रखें ताकि आप पहले दृश्य index को binary-search कर सकें। जब viewport के ऊपर एक माप अनुमान से भिन्न हो, तो दृश्य सामग्री को कूदने से रोकने के लिए `scrollTop` समायोजित करें।
- **Overscan।** ऊपर और नीचे कुछ पंक्तियाँ तेज़ scrolling के दौरान ख़ाली चमक छिपाती हैं। बहुत अधिक लाभ मिटा देती हैं।
- **स्थिर keys और recycled state।** एक recycled पंक्ति को पिछले item का focus, इनपुट पाठ, checkbox state, या विस्तारित state नहीं रखना चाहिए। उस state को अपने डेटा मॉडल में रखें, item पहचान द्वारा keyed, और पंक्ति render होने पर इसे बहाल करें।
- **Accessibility।** वास्तविक गिनती और हर पंक्ति की स्थिति उजागर करें (सूचियों के लिए `aria-setsize` और `aria-posinset`, grids के लिए `aria-rowcount` और `aria-rowindex`), keyboard focus को एक render हुई पंक्ति पर रखें, और जब उपयोगकर्ता arrow से किनारे के पार जाए तो focused item को range में scroll करें।
- **Grids और दो आयाम।** spreadsheets पंक्तियों और columns दोनों को virtualize करती हैं; अंकगणित हर अक्ष पर समान है।
- **पहले `content-visibility` पर विचार करें।** मध्यम लंबे पृष्ठों के लिए, `contain-intrinsic-size` के साथ CSS `content-visibility: auto` browser को off-screen खंडों का rendering छोड़ने देता है जबकि उन्हें खोजने योग्य और सुलभ रखता है।
- **पैमाने पर परखें।** development में 100,000 नकली पंक्तियाँ उत्पन्न करें और सबसे धीमे समर्थित device पर profile करें।

## ज्ञात उपयोग

- रिएक्ट के लिए रिएक्ट-विंडो और रिएक्ट-वर्चुअलाइज़्ड (ब्रायन वॉन द्वारा), और टैनस्टैक वर्चुअल, जो रिएक्ट, सॉलिड, व्यू, स्वेल्ट, और सादे जावास्क्रिप्ट के लिए एक हेडलेस लाइब्रेरी है।
- एंड्रॉइड का `RecyclerView` और iOS के `UITableView` और `UICollectionView`, जो उपयोगकर्ता के scroll करने पर cells फिर से उपयोग करते हैं।
- विंडोज़ प्रेज़ेंटेशन फ़ाउंडेशन का `VirtualizingStackPanel`, जिसे सूची controls default रूप से उपयोग करते हैं।
- विज़ुअल स्टूडियो कोड (Monaco editor के ज़रिए) जैसे code editors बहुत बड़ी files की केवल दृश्य पंक्तियाँ render करते हैं।
- एजी ग्रिड जैसे data grid घटक पंक्तियों और columns दोनों को virtualize करते हैं।

## संबंधित पैटर्न

- [पेजिनेशन](../पेजिनेशन/): डेटा को अलग पृष्ठों में बाँटता है; virtualization render लागत सीमित करते हुए निरंतर scrolling रखता है, और दोनों बहुत बड़े server-पक्ष डेटा सेटों के लिए मिलते हैं।
- [लेज़ी लोड](../लेज़ी-लोड/): ज़रूरत तक डेटा या assets fetch करना टालता है; virtualization rendering टालता है। infinite scroll virtualization के बिना lazy loading है।
- [फ़्लाईवेट](../फ़्लाईवेट/): memory बचाने के लिए objects साझा करता है; virtualized पंक्तियाँ एक समान विचार हैं, कुछ भारी objects कई items का स्थान लेते हुए।
- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): row pool महँगे elements को बनाने और त्यागने के बजाय फिर से उपयोग करता है।
- [स्केलेटन स्क्रीन](../स्केलेटन-स्क्रीन/): उन items के लिए placeholder पंक्तियाँ जिनका डेटा अभी लोड हो रहा है।
- [डिबाउंस और थ्रॉटल](../डिबाउंस-और-थ्रॉटल/): scroll प्रबंधन animation frames तक throttled है, और filter इनपुट आमतौर पर debounced होते हैं।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): item key द्वारा render की पंक्तियों या मापी ऊँचाइयों को cache करना दोहराए काम से बचाता है।

## संदर्भ और आगे पढ़ने के लिए

- patterns.dev (Lydia Hallie और Addy Osmani), “List Virtualization”, Performance Patterns खंड में।
- web.dev, “Virtualize large lists with react-window”। <https://web.dev/articles/virtualize-long-lists-react-window>
- web.dev, “How large DOM sizes affect interactivity, and what you can do about it”। <https://web.dev/articles/dom-size-and-interactivity>
- web.dev, “content-visibility: the new CSS property that boosts your rendering performance”। <https://web.dev/articles/content-visibility>
- Brian Vaughn, react-window repository और दस्तावेज़ीकरण। <https://github.com/bvaughn/react-window>
- TanStack Virtual दस्तावेज़ीकरण। <https://tanstack.com/virtual/latest>
- MDN Web Docs, “Window: requestAnimationFrame() method”। <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs, “content-visibility”। <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility>
- W3C Web Accessibility Initiative, “Feed Pattern”, ARIA Authoring Practices Guide। <https://www.w3.org/WAI/ARIA/apg/patterns/feed/>

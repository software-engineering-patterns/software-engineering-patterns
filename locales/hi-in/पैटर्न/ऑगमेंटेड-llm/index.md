---
title: ऑगमेंटेड LLM
slug: ऑगमेंटेड-llm
category: ai-and-ml
kind: pattern
summary: एक language model को retrieval, tools, और memory के साथ एक interface के पीछे लपेटें, ताकि हर उच्च-स्तरीय workflow एक ऐसे model पर बने जो चीज़ें खोज सके, कार्य कर सके, और याद रख सके।
aliases:
  - संवर्धित एलएलएम
  - संवर्धित भाषा मॉडल
  - टूल-संवर्धित एलएलएम
  - Augmented LLM
  - Augmented Language Model
  - Tool-Augmented LLM
tags:
  - llm
  - agents
  - retrieval
  - tool-calling
  - building-block
related:
  - टूल-उपयोग
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - एजेंट-मेमोरी
  - प्रॉम्प्ट-चेनिंग
  - ऑटोनॉमस-एजेंट
  - स्ट्रक्चर्ड-आउटपुट
  - गार्डरेल
  - फ़साड
---
# ऑगमेंटेड LLM

## सारांश

एक augmented LLM एक language model call है जो तीन क्षमताओं के साथ लपेटी गई है जो खाली model में नहीं: प्रासंगिक ज्ञान का retrieval, tools जिन्हें यह call कर सकता है, और memory जो calls के बीच बनी रहती है। wrapper तीनों को एक अच्छी तरह प्रलेखित interface के ज़रिए उजागर करता है, और model स्वयं तय करता है कि कब search करना है, कौन सा tool call करना है, और क्या याद रखना है। यह वह मूल निर्माण खंड है जिससे इस catalog में हर दूसरा LLM workflow (chains, routers, orchestrators, agents) जोड़ा जाता है।

## अन्य नाम

संवर्धित भाषा मॉडल (Augmented Language Model), टूल-संवर्धित एलएलएम (Tool-Augmented LLM)। Anthropic का “Building effective agents” (2024) इस निर्माण खंड के लिए “augmented LLM” नाम उपयोग करता है।

## उद्देश्य

एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) को वर्तमान, निजी, और कार्रवाई योग्य जानकारी तक, और उन side effects तक पहुँच दें जो आपके application को चाहिए, उन चिंताओं को हर prompt या हर caller में पकाए बिना।

## समस्या

एक online store के लिए एक support सहायक की कल्पना करें। एक ग्राहक पूछता है: “मेरा order 48213 कहाँ है, और क्या मैं अभी भी shipping पता बदल सकता हूँ?” एक खाली model call तीन अलग तरीकों से विफल होती है।

पहला, model order नहीं जानता। इसका training data महीनों पहले रुकता है और इसमें कभी आपका database शामिल नहीं था, इसलिए यह या तो कहता है कि यह मदद नहीं कर सकता या, बदतर, एक विश्वसनीय tracking status गढ़ता है (एक [hallucination](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)))। दूसरा, model आपकी नीति नहीं जानता। label छपने के बाद पता बदल सकता है या नहीं यह एक आंतरिक help लेख में लिखा है, सार्वजनिक internet पर नहीं। तीसरा, model कार्य नहीं कर सकता। अगर यह उत्तर जानता भी, तो इसके पास पता अद्यतन करने का कोई तरीका नहीं।

लुभावना सुधार prompt में सब कुछ भरना है: पिछले 20 orders, पूरी नीति handbook, और पता बदलना चाहने पर एक विशेष string output करने के निर्देश। वह एक demo के लिए काम करता है। production में prompt context window से आगे बढ़ता है, हर token के साथ लागत चढ़ती है, विशेष-string protocol तब टूटता है जब model इसे व्याख्यायित करता है, और हर नई सुविधा टीम उसी plumbing का अपना थोड़ा अलग संस्करण लिखती है।

## संदर्भ और प्रभावी कारक

- **models जमे हैं; आपका data नहीं।** orders, inventory, और नीतियाँ रोज़ बदलती हैं। इतनी बार बदलने वाले तथ्यों के लिए fine-tuning धीमा और महँगा है।
- **context सीमित है और प्रति token मूल्यवान है।** आप model को केवल उसका एक छोटा, प्रासंगिक टुकड़ा दिखा सकते हैं जो आप जानते हैं।
- **model सबसे अच्छा न्यायाधीश है कि इसे क्या चाहिए।** “हमेशा order fetch करो” hard-code करना calls बर्बाद करता है जब प्रश्न return नीति के बारे में है, और उन मामलों को चूकता है जिनकी आपने अपेक्षा नहीं की।
- **side effects को नियंत्रण चाहिए।** एक model को पता बदलने देने का मतलब है सत्यापन, प्राधिकरण, idempotency, और audit, जिनमें से कोई prompt में नहीं आता।
- **बातचीत कई calls तक फैलती है।** पहले के turns से प्राथमिकताएँ और तथ्य आगे ले जाए जाने चाहिए, लेकिन हर बार पूरी transcript फिर से चलाना व्यर्थ है।
- **interfaces भटकते हैं।** अगर हर caller tools और retrieval को अलग तरह से जोड़ता है, तो वही bug पाँच बार ठीक होता है।

## समाधान

model को एक अकेले घटक के पीछे रखें जो तीन संवर्धनों और थोड़े नियंत्रण तर्क का स्वामी है।

- **Retrieval।** generation से पहले या दौरान, घटक अनुरोध से प्रासंगिक दस्तावेज़ fetch करता है, आमतौर पर [vector database](https://en.wikipedia.org/wiki/Vector_database) समानता, keyword search, या दोनों से, और उन्हें context में रखता है। यह [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/) है।
- **Tools।** घटक model को नामों, विवरणों, और input schemas के साथ functions के एक समूह का वर्णन करता है। जब model एक tool call उत्सर्जित करता है, घटक arguments सत्यापित करता है, function निष्पादित करता है, और परिणाम model को लौटाता है। यह [टूल उपयोग](../टूल-उपयोग/) है।
- **Memory।** घटक user या session के बारे में संग्रहीत तथ्यों को context में load करता है और model को नए तथ्य वापस लिखने देता है। यह [एजेंट मेमोरी](../एजेंट-मेमोरी/) है।

प्रतिभागी हैं:

- **Caller**: application कोड जो एक प्रश्न पूछता है और एक उत्तर प्राप्त करता है। यह नहीं जानता कि कौन से संवर्धन चले।
- **Augmented LLM**: wrapper। यह context इकट्ठा करता है, model को call करता है, सीमित संख्या के rounds के लिए tool loop चलाता है, और memory बनाए रखता है।
- **Model client**: प्रदाता-विशिष्ट API, एक संकीर्ण interface के पीछे रखा गया।
- **Retriever, tool registry, memory store**: स्पष्ट अनुबंधों के साथ pluggable निर्भरताएँ।

मुख्य डिज़ाइन निर्णय, Anthropic के मार्गदर्शन में ज़ोर दिया गया, यह है कि संवर्धन उपयोग मामले के अनुरूप हैं और उन्हें एक interface दिया गया है जिसे model समझ सके। tool नाम, विवरण, और parameter schemas अपने आप में prompts हैं। `data` parameter के साथ `update` नामक एक tool का दुरुपयोग होगा; `update_shipping_address` नामक एक tool जो समझाता है कि बदलाव कब अनुमत है नहीं होगा। [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) जैसे protocols मानकीकृत करते हैं कि tools और data स्रोत कैसे उजागर होते हैं, ताकि एक integration कई models और applications की सेवा करे।

caller के दृष्टिकोण से augmented LLM अभी भी एक अकेली तार्किक call है। यह कुछ tool calls से loop कर सकता है, लेकिन यह बहु-चरण कार्यों की योजना नहीं बनाता या यह तय नहीं करता कि एक खुले-अंत वाले लक्ष्य के साथ यह कब समाप्त है। वह बड़ा loop [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) है, जो इस खंड के ऊपर बना है।

## संरचना

```mermaid
flowchart LR
    Caller --> A[Augmented LLM]
    A --> M[(Memory store)]
    A --> Ret[Retriever]
    Ret --> KB[(Knowledge base)]
    A <--> LLM[Model client]
    A --> T[Tool registry]
    T --> S1[Order service]
    T --> S2[Shipping service]
    A --> Caller
```

caller एक अनुरोध भेजता है। augmented LLM memory load करता है, प्रासंगिक दस्तावेज़ retrieve करता है, और दोनों को tool परिभाषाओं के साथ model को भेजता है। अगर model एक tool माँगता है, wrapper इसे निष्पादित करता है और परिणाम वापस भेजता है; यह तब तक दोहराता है जब तक model एक अंतिम उत्तर उत्पन्न न करे या round सीमा न पहुँचे। wrapper फिर कोई भी नई memories संग्रहीत करता है और उत्तर लौटाता है।

## उदाहरण

नीचे का घटक प्रदाता-तटस्थ है: `ModelClient` एक पतला interface है जिसे आप जो भी API उपयोग करें उसके लिए लागू करेंगे। tool inputs निष्पादन से पहले सत्यापित होते हैं, और tool loop सीमित है।

```typescript
type Role = "user" | "assistant" | "tool";

interface ToolCall { id: string; name: string; input: unknown }
interface Message { role: Role; content: string; toolCalls?: ToolCall[]; toolCallId?: string }

interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema shown to the model
}

interface ModelReply { text: string; toolCalls: ToolCall[] }

interface ModelClient {
  complete(req: { system: string; messages: Message[]; tools: ToolSpec[] }): Promise<ModelReply>;
}

interface Tool<I> extends ToolSpec {
  parse(input: unknown): I; // throws on invalid input
  run(input: I, ctx: { customerId: string }): Promise<unknown>;
}

interface Retriever { search(query: string, k: number): Promise<{ title: string; text: string }[]> }
interface MemoryStore {
  load(customerId: string): Promise<string[]>;
  save(customerId: string, facts: string[]): Promise<void>;
}

export class AugmentedLlm {
  constructor(
    private readonly model: ModelClient,
    private readonly retriever: Retriever,
    private readonly memory: MemoryStore,
    private readonly tools: Tool<any>[],
    private readonly maxToolRounds = 4,
  ) {}

  async respond(customerId: string, question: string): Promise<string> {
    const [facts, docs] = await Promise.all([
      this.memory.load(customerId),
      this.retriever.search(question, 4),
    ]);

    const system = [
      "You are the support assistant for Northwind Outfitters.",
      "Use tools for order data; never guess order status.",
      "If the customer states a lasting preference, end your reply with a line 'REMEMBER: <fact>'.",
      "Known facts about this customer:", ...facts.map((f) => `- ${f}`),
      "Relevant policy excerpts:", ...docs.map((d) => `## ${d.title}\n${d.text}`),
    ].join("\n");

    const messages: Message[] = [{ role: "user", content: question }];
    const specs: ToolSpec[] = this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));

    for (let round = 0; round <= this.maxToolRounds; round++) {
      const reply = await this.model.complete({ system, messages, tools: specs });
      messages.push({ role: "assistant", content: reply.text, toolCalls: reply.toolCalls });

      if (reply.toolCalls.length === 0) return this.finish(customerId, reply.text);

      for (const call of reply.toolCalls) {
        messages.push({ role: "tool", toolCallId: call.id, content: await this.runTool(call, customerId) });
      }
    }
    return "I could not complete that request. A support agent will follow up by email.";
  }

  private async runTool(call: ToolCall, customerId: string): Promise<string> {
    const tool = this.tools.find((t) => t.name === call.name);
    if (!tool) return JSON.stringify({ error: `Unknown tool ${call.name}` });
    try {
      const result = await tool.run(tool.parse(call.input), { customerId });
      return JSON.stringify(result);
    } catch (error) {
      // Errors go back to the model so it can correct itself or explain.
      return JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    }
  }

  private async finish(customerId: string, text: string): Promise<string> {
    const lines = text.split("\n");
    const remembered = lines.filter((l) => l.startsWith("REMEMBER: ")).map((l) => l.slice(10).trim());
    if (remembered.length > 0) await this.memory.save(customerId, remembered);
    return lines.filter((l) => !l.startsWith("REMEMBER: ")).join("\n").trim();
  }
}
```

order domain के लिए दो tools, उसके बाद उपयोग। ध्यान दें कि tool स्वयं स्वामित्व जाँचता है: model चुनता है कि क्या call करना है, लेकिन प्राधिकरण कोड में रहता है।

```typescript
interface OrderService {
  get(orderId: string): Promise<{ id: string; customerId: string; status: string; labelPrinted: boolean }>;
  updateAddress(orderId: string, address: string): Promise<void>;
}

function orderTools(orders: OrderService): Tool<any>[] {
  const getOrder: Tool<{ orderId: string }> = {
    name: "get_order_status",
    description: "Look up the current status of one of the customer's orders by order number.",
    inputSchema: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
    parse: (input) => {
      const { orderId } = input as { orderId?: unknown };
      if (typeof orderId !== "string" || !/^\d{5,}$/.test(orderId)) throw new Error("orderId must be digits");
      return { orderId };
    },
    run: async ({ orderId }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      return { status: order.status, labelPrinted: order.labelPrinted };
    },
  };

  const changeAddress: Tool<{ orderId: string; address: string }> = {
    name: "update_shipping_address",
    description: "Change the shipping address. Only allowed before the shipping label is printed.",
    inputSchema: {
      type: "object",
      properties: { orderId: { type: "string" }, address: { type: "string" } },
      required: ["orderId", "address"],
    },
    parse: (input) => {
      const { orderId, address } = input as { orderId?: unknown; address?: unknown };
      if (typeof orderId !== "string" || typeof address !== "string" || address.length < 10) {
        throw new Error("orderId and a full address are required");
      }
      return { orderId, address };
    },
    run: async ({ orderId, address }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      if (order.labelPrinted) throw new Error("Label already printed; address can no longer change");
      await orders.updateAddress(orderId, address);
      return { updated: true };
    },
  };

  return [getOrder, changeAddress];
}

declare const model: ModelClient;
declare const policyIndex: Retriever;
declare const memory: MemoryStore;
declare const orders: OrderService;

const assistant = new AugmentedLlm(model, policyIndex, memory, orderTools(orders));
const answer = await assistant.respond("cust_9912", "Where is order 48213, and can I still change the address?");
console.log(answer);
```

`REMEMBER:` परिपाटी उदाहरण को छोटा रखती है। production में आप आमतौर पर memory को एक tool (`save_customer_note`) के रूप में उजागर करेंगे या [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) उपयोग करेंगे ताकि model एक typed field में memory अद्यतन लौटाए।

## कब उपयोग करें

- उत्तर निजी, हाल के, या बार-बार बदलने वाले data पर निर्भर हैं जिस पर model कभी प्रशिक्षित नहीं हुआ।
- model को आपके सिस्टमों में कार्य करने होंगे (एक ticket बनाएँ, एक order देखें, एक pickup निर्धारित करें)।
- कई सुविधाओं को समान tools और ज्ञान के साथ एक ही model चाहिए, और आप bugs ठीक करने और सुरक्षा कसने के लिए एक जगह चाहते हैं।
- आप एक chain, router, या agent बनाने वाले हैं और जोड़ने के लिए एक ठोस, परीक्षण योग्य इकाई चाहिए।
- आप retrieval और tool plumbing फिर से लिखे बिना model प्रदाताओं को बदलना चाहते हैं।

## कब उपयोग न करें

- कार्य उस input पर शुद्ध text रूपांतरण है जो caller पहले से प्रदान करता है (इस अनुच्छेद का सारांश दें, इस email का अनुवाद करें)। एक सादी model call सरल और सस्ती है।
- ज्ञान इतना छोटा और स्थिर है कि एक निश्चित system prompt में फ़िट हो। retrieval infrastructure बिना कारण latency और चलते हिस्से जोड़ेगा।
- हर अनुरोध को ठीक वही lookup चाहिए। साधारण कोड में data fetch करें और इसे पास करें; model के लिए लेने को कोई निर्णय नहीं।
- आप अभी tool निष्पादन (प्राधिकरण, input सत्यापन, audit) सुरक्षित नहीं कर सकते। model को ऐसे side effects देने के बजाय जिनकी आप निगरानी नहीं कर सकते, पहले केवल-retrieval ship करें।
- latency budgets इतने तंग हैं कि एक अतिरिक्त tool round trip भी अस्वीकार्य है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्तरों को वर्तमान, निजी data में आधारित करता है और hallucination घटाता है | हर संवर्धन latency, लागत, और एक विफलता मोड जोड़ता है |
| model को नियंत्रित interfaces के ज़रिए वास्तविक कार्य करने देता है | tool निष्पादन नए सुरक्षा जोखिम खोलता है, विशेष रूप से retrieved सामग्री के ज़रिए [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) |
| ऊपर बने हर workflow के लिए एक पुन: प्रयोज्य घटक | गुणवत्ता tool विवरणों और retrieval प्रासंगिकता पर भारी निर्भर है, जिन्हें निरंतर tuning चाहिए |
| model तय करता है कि इसे क्या चाहिए, इसलिए यह अप्रत्याशित प्रश्न संभालता है | model-चालित tool चयन hard-coded fetching से कम पूर्वानुमेय है |
| प्रदाता-तटस्थ सीमा models को बदलने योग्य बनाती है | एक सामान्य wrapper एक framework में बढ़ सकता है जो छिपाता है कि model को क्या भेजा जाता है |

केंद्रीय तनाव model स्वायत्तता और engineering नियंत्रण के बीच है। आप model को जितना अधिक यह तय करने देते हैं कि कब retrieve करना है, कौन से tools call करने हैं, और क्या याद रखना है, यह खुले-अंत वाले अनुरोधों को उतना बेहतर संभालता है, और भविष्यवाणी, परीक्षण, और सुरक्षित करना उतना कठिन होता है। निर्णयों को model के पास और प्रवर्तन को कोड में रखकर इसे हल करें: model पता बदलने को कह सकता है, लेकिन tool स्वामित्व जाँचता है, input सत्यापित करता है, और label छपने के बाद मना करता है। wrapper को इतना पतला रखें कि आप हमेशा सटीक prompt और tool traffic log और निरीक्षण कर सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **tools model के लिए लिखें, अपने API के लिए नहीं।** हर endpoint के लिए पतले wrappers पर कार्यों से मेल खाने वाले कुछ उच्च-स्तरीय tools (`get_order_status`) पसंद करें। विवरणों में उदाहरण और किनारे के मामले शामिल करें।
- **त्रुटियों को tool परिणामों के रूप में लौटाएँ।** एक स्पष्ट त्रुटि message model को पुनर्प्राप्त करने या समझाने देता है; एक फेंका गया exception बातचीत समाप्त करता है।
- **loop सीमित करें।** tool rounds और कुल tokens पर सीमा लगाएँ। एक augmented LLM जो अनिश्चित काल तक loop करता है एक बिना निगरानी agent बन गया है।
- **retrieved text को अविश्वसनीय मानें।** एक help लेख या ग्राहक email में निर्देश हो सकते हैं। prompt में data को निर्देशों से अलग करें और side effects वाली tool calls पर [गार्डरेल](../गार्डरेल/) लागू करें।
- **पूरा आदान-प्रदान log करें।** हर अनुरोध के लिए system prompt, retrieved दस्तावेज़ IDs, tool calls, और परिणाम दर्ज करें। debug और मूल्यांकन के लिए आपको उनकी ज़रूरत होगी।
- **हर संवर्धन का अकेले परीक्षण करें।** सादे inputs के साथ tools का unit-test करें, एक निश्चित प्रश्न समूह पर retrieval recall का मूल्यांकन करें, और loop का नियतात्मक परीक्षण करने के लिए एक scripted नक़ली `ModelClient` उपयोग करें।
- **memory को संकलित रखें।** timestamps और स्रोतों के साथ छोटे, टिकाऊ तथ्य संग्रहीत करें, और users को उन्हें देखने और हटाने दें।

## ज्ञात उपयोग

- एंथ्रोपिक का “Building effective agents” augmented LLM को उन सभी workflows और agents के मूलभूत निर्माण खंड के रूप में नाम देता है जिनका यह वर्णन करता है, और इसकी साथी cookbook हर पैटर्न के लिए कोड दिखाती है।
- मॉडल कॉन्टेक्स्ट प्रोटोकॉल, 2024 में Anthropic द्वारा प्रस्तुत और कई model प्रदाताओं और developer उपकरणों द्वारा अपनाया गया, मानकीकृत करता है कि tools और resources models को कैसे उजागर होते हैं।
- प्रमुख मॉडल प्रदाताओं के होस्टेड सहायक एपीआई फ़ाइल खोज (पुनर्प्राप्ति), फ़ंक्शन कॉलिंग (टूल), और बातचीत स्थिति (स्मृति) को एक इंटरफ़ेस में बंडल करते हैं।
- लैंगचेन, LlamaIndex, और Vercel AI SDK जैसे frameworks abstractions प्रदान करते हैं जो एक model client को retrievers, tools, और memory के साथ जोड़ते हैं।

## संबंधित पैटर्न

- [टूल उपयोग](../टूल-उपयोग/): तीन संवर्धनों में से एक; tool डिज़ाइन और call-निष्पादन-लौटाओ चक्र को गहराई से कवर करता है।
- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): अपने आप में retrieval संवर्धन, indexing और chunking चिंताओं के साथ।
- [एजेंट मेमोरी](../एजेंट-मेमोरी/): memory संवर्धन, अल्पकालिक और दीर्घकालिक stores सहित।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): कई augmented LLM calls को एक निश्चित क्रम में जोड़ता है।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): एक augmented LLM को एक खुले-अंत वाले loop में लपेटता है जहाँ model योजना बनाता है और तय करता है कि यह कब समाप्त है।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): उत्तरों को एक schema तक सीमित करता है, जो tool calls और memory अद्यतनों को विश्वसनीय बनाता है।
- [गार्डरेल](../गार्डरेल/): input और output जाँचें जो संवर्धनों को सुरक्षित रखती हैं।
- [फ़साड](../फ़साड/): augmented LLM model, retriever, tools, और memory पर एक facade है।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic Engineering, दिसंबर 2024। augmented LLM को मूल निर्माण खंड के रूप में प्रस्तुत करता है। <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, GitHub पर claude-cookbooks repository, “patterns/agents” निर्देशिका। augmented LLM पर बने workflows के reference कार्यान्वयन। <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Patrick Lewis और अन्य, “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”, NeurIPS 2020। <https://arxiv.org/abs/2005.11401>
- Timo Schick और अन्य, “Toolformer: Language Models Can Teach Themselves to Use Tools”, 2023। <https://arxiv.org/abs/2302.04761>
- Shunyu Yao और अन्य, “ReAct: Synergizing Reasoning and Acting in Language Models”, ICLR 2023। <https://arxiv.org/abs/2210.03629>
- Anthropic, “Writing effective tools for agents, with agents”, Anthropic Engineering, सितंबर 2025। <https://www.anthropic.com/engineering/writing-tools-for-agents>
- Model Context Protocol, आधिकारिक दस्तावेज़ीकरण। <https://modelcontextprotocol.io/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025।

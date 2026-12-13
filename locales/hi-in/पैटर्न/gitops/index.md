---
title: GitOps
slug: gitops
category: devops
kind: pattern
summary: एक सिस्टम की declarative वांछित state को Git में रखें और software agents को इसे निरंतर खींचने और चलते सिस्टम को इससे मेल खाने के लिए सामंजस्य करने दें।
aliases:
  - गिटऑप्स
  - पुल रिक्वेस्ट द्वारा संचालन
  - GitOps
  - Operations by Pull Request
tags:
  - devops
  - deployment
  - kubernetes
  - automation
related:
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - पॉलिसी-ऐज़-कोड
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिप्लॉयमेंट
  - ऑडिट-ट्रेल
  - ट्रंक-आधारित-डेवलपमेंट
---
# GitOps

## सारांश

GitOps एक संचालन मॉडल है जिसमें एक Git repository एक सिस्टम की पूर्ण, declarative वांछित state रखता है, और लक्ष्य वातावरण के अंदर चलते agents निरंतर उस state को खींचते हैं और live सिस्टम को इसकी ओर सामंजस्य करते हैं। आप एक commit merge करके production बदलते हैं, और एक को revert करके rollback करते हैं। Git और वास्तविकता के बीच कोई भी अंतर पता लगाया जाता है और, default रूप से, ठीक किया जाता है।

## अन्य नाम

पुल रिक्वेस्ट द्वारा संचालन (Operations by Pull Request), वह वाक्यांश जो Weaveworks ने 2017 में यह शब्द प्रस्तुत करते समय उपयोग किया। उपकरण कभी-कभी तंत्र को “pull-based deployment” या “continuous reconciliation” के रूप में वर्णित करते हैं।

## उद्देश्य

Git को इस बात के लिए सत्य का एकमात्र स्रोत बनाएँ कि क्या चलना चाहिए, हर बदलाव को समीक्षा योग्य और पलटने योग्य बनाएँ, और चलते सिस्टम को उस सत्य पर स्वचालित रूप से अभिसरित रखें, deployment pipelines को production पर सीधी write पहुँच दिए बिना।

## समस्या

एक platform टीम एक दर्जन [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) clusters संचालित करती है। application टीमें एक CI pipeline के ज़रिए deploy करती हैं जो हर build के अंत में `kubectl apply` चलाती है। इसलिए pipeline हर cluster के लिए administrator credentials रखती है, CI सिस्टम में संग्रहीत। एक incident debug करते एक engineer ने हाथ से एक deployment घटाया और इसे वापस बढ़ाना भूल गया। दूसरे ने एक सुधार परखने के लिए सीधे एक ConfigMap patch किया। एक तीसरे ने “बस आज़माने के लिए” staging के विरुद्ध एक feature branch से एक pipeline चलाई।

एक सप्ताह बाद, कोई आत्मविश्वास से नहीं कह सकता कि production में क्या चल रहा है या क्यों। pipeline logs दिखाते हैं कि क्या लागू किया गया, लेकिन यह नहीं कि तब से क्या बदला है। repository में manifests की cluster से तुलना दर्जनों अंतर दिखाती है, कुछ जानबूझकर और कुछ आकस्मिक। जब एक विफल upgrade के बाद एक cluster फिर से बनाना होता है, टीम को एहसास होता है कि repository इसका एक विश्वसनीय वर्णन नहीं है।

दो समस्याएँ एक साथ उलझी हैं। सत्य का स्रोत अस्पष्ट है, क्योंकि repository, pipeline इतिहास, और cluster सभी असहमत हैं। और deployment push-आधारित है, इसलिए push के बाद सिस्टम के भटकने पर कुछ भी नोटिस नहीं करता।

## संदर्भ और प्रभावी कारक

- **declarative platforms एक declarative workflow आमंत्रित करते हैं।** Kubernetes जैसे orchestrators पहले से संसाधनों को एक घोषित spec की ओर सामंजस्य करते हैं; घोषणाओं को बस एक आधिकारिक घर चाहिए।
- **Git पहले से समीक्षा, इतिहास, और लेखकत्व प्रदान करता है।** pull requests, हस्ताक्षरित commits, और branch सुरक्षा बदलाव नियंत्रित करने के परिपक्व उपकरण हैं।
- **CI में credentials एक बड़ी हमला सतह हैं।** एक pipeline जो हर cluster पर push कर सकती है वह pipeline है जो, समझौता होने पर, हर cluster नष्ट कर सकती है।
- **भटकाव होता है।** मनुष्य और दूसरे उपकरण live सिस्टम बदलते हैं; एक बार का push कभी नोटिस नहीं करता।
- **rollback तेज़ और स्पष्ट होना चाहिए।** एक incident में, लोगों को वापस जाने का एक अच्छी तरह समझा तरीक़ा चाहिए।
- **सब कुछ Git में नहीं आता।** secrets, उत्पन्न मान, और runtime डेटा को अलग संभालना चाहिए।

## समाधान

पूरी वांछित state को declarative रूप से वर्णित करें और इसे Git में संग्रहीत करें। हर लक्ष्य वातावरण के अंदर या बगल में एक agent (अक्सर एक operator या controller कहलाता) चलाएँ। agent Git से वांछित state खींचता है, वास्तविक state देखता है, अंतर गणना करता है, और वास्तविक के वांछित से मेल खाने तक बदलाव लागू करता है। यह इसे हर नए commit पर और एक timer पर दोहराता है, इसलिए manual बदलाव पलटे जाते हैं या कम से कम रिपोर्ट किए जाते हैं।

OpenGitOps project, Cloud Native Computing Foundation के तहत, इसे चार सिद्धांतों में संक्षिप्त करता है: वांछित state **declarative** है; यह पूर्ण इतिहास के साथ **versioned और अपरिवर्तनीय** है; इसे software agents द्वारा **स्वचालित रूप से खींचा** जाता है; और इसे **निरंतर सामंजस्य** किया जाता है, agents वास्तविक state देखते हुए और वांछित state लागू करते हुए।

CI pipeline की भूमिका सिकुड़ती है। यह artifacts बनाती और परखती है, फिर विन्यास repository में एक बदलाव प्रस्तावित करती है, आमतौर पर एक image digest अद्यतन करके। उस बदलाव को merge करना ही deployment है। pipeline कभी cluster को नहीं छूती।

प्रतिभागी हैं:

- **Configuration repository**: manifests, Helm values, Kustomize overlays, या दूसरी घोषणाएँ रखने वाला Git repository, आमतौर पर प्रति वातावरण एक directory।
- **Reconciliation agent**: वातावरण में चलता है, वांछित state खींचता है, diff करता है, लागू करता है, और status रिपोर्ट करता है। Argo CD और Flux सामान्य उदाहरण हैं।
- **Target system**: cluster या platform जो वर्तमान state उजागर करता है और declarative updates स्वीकार करता है।
- **CI pipeline**: artifacts बनाती और प्रकाशित करती है और विन्यास repository अद्यतन करने के लिए pull requests खोलती है।
- **Reviewers और policies**: मनुष्य और स्वचालित जाँचें, जैसे [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/), जो merge से पहले बदलाव स्वीकृत करती हैं।

## संरचना

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Config[(Config repo in Git)]
    CI[CI pipeline] -->|PR: bump image digest| Config
    CI --> Registry[(Artifact registry)]
    subgraph Cluster[Target environment]
        Agent[Reconciliation agent] -->|apply diff| Live[Running resources]
        Live -->|actual state| Agent
    end
    Agent -->|pull desired state| Config
    Live -->|pull images| Registry
    Agent -->|sync status| Config
```

cluster में जाते तीरों की दिशा पर ध्यान दें: बाहर से कुछ भी अंदर push नहीं करता। agent Git से खींचता है और runtime registry से images खींचता है। CI केवल Git और registry में लिखता है। वह उलटाव GitOps के लिए सुरक्षा तर्क है: production बदलने के credentials production के अंदर रहते हैं, एक agent द्वारा रखे जिसका एकमात्र निर्देश है “इस commit से मेल खाओ”।

## उदाहरण

निम्नलिखित TypeScript एक जानबूझकर छोटा सामंजस्य agent है, उस तंत्र को दिखाने के लिए जिसे Argo CD और Flux जैसे उपकरण कहीं अधिक गहराई से लागू करते हैं। यह एक अंतराल पर चलता है, वातावरण की branch पर नवीनतम commit हल करता है, content hash द्वारा वांछित और live संसाधनों की तुलना करता है, अंतर लागू करता है, Git से हटाए संसाधनों को काटता है, और भटकाव रिपोर्ट करता है।

```typescript
import { createHash } from "node:crypto";

export interface Resource {
  kind: string;
  name: string;
  spec: Record<string, unknown>;
}

export interface DesiredStateSource {
  headCommit(branch: string): Promise<string>;
  resourcesAt(commit: string, path: string): Promise<Resource[]>;
}

export interface Cluster {
  list(managedBy: string): Promise<Resource[]>;
  apply(resource: Resource, managedBy: string): Promise<void>;
  remove(resource: Resource): Promise<void>;
}

export interface SyncReport {
  commit: string;
  applied: string[];
  pruned: string[];
  driftCorrected: string[];
  inSync: boolean;
}

const keyOf = (r: Resource) => `${r.kind}/${r.name}`;

// Stable hash: sort keys so field order in YAML does not count as drift.
function digest(spec: unknown): string {
  const canonical = JSON.stringify(spec, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
  return createHash("sha256").update(canonical).digest("hex");
}

export class Reconciler {
  private lastSyncedCommit?: string;

  constructor(
    private readonly source: DesiredStateSource,
    private readonly cluster: Cluster,
    private readonly opts: { branch: string; path: string; appName: string; prune: boolean },
  ) {}

  async reconcile(): Promise<SyncReport> {
    const commit = await this.source.headCommit(this.opts.branch);
    const desired = new Map((await this.source.resourcesAt(commit, this.opts.path)).map((r) => [keyOf(r), r]));
    const live = new Map((await this.cluster.list(this.opts.appName)).map((r) => [keyOf(r), r]));

    const applied: string[] = [];
    const driftCorrected: string[] = [];
    for (const [key, want] of desired) {
      const have = live.get(key);
      if (have && digest(have.spec) === digest(want.spec)) continue;
      await this.cluster.apply(want, this.opts.appName);
      // A difference with no new commit means someone changed the live system.
      (have && commit === this.lastSyncedCommit ? driftCorrected : applied).push(key);
    }

    const pruned: string[] = [];
    if (this.opts.prune) {
      for (const [key, have] of live) {
        if (!desired.has(key)) {
          await this.cluster.remove(have);
          pruned.push(key);
        }
      }
    }

    this.lastSyncedCommit = commit;
    return { commit, applied, pruned, driftCorrected, inSync: true };
  }
}
```

agent cluster के अंदर अपने namespace तक सीमित credentials के साथ चलता है। CI उन्हें कभी नहीं देखता।

```typescript
const reconciler = new Reconciler(gitSource, inClusterApi, {
  branch: "main",
  path: "environments/production/checkout",
  appName: "checkout",
  prune: true,
});

async function loop(): Promise<never> {
  for (;;) {
    try {
      const report = await reconciler.reconcile();
      if (report.driftCorrected.length > 0) {
        await alert(`checkout: reverted manual changes to ${report.driftCorrected.join(", ")}`);
      }
      console.info(JSON.stringify({ event: "gitops.sync", ...report }));
    } catch (error) {
      console.error(JSON.stringify({ event: "gitops.sync_failed", error: String(error) }));
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
}

void loop();

declare const gitSource: DesiredStateSource;
declare const inClusterApi: Cluster;
declare function alert(message: string): Promise<void>;
```

एक release अब ऐसी दिखती है: CI `checkout` बनाता है और image push करता है, फिर `environments/staging/checkout/deployment.yaml` को नए image digest में बदलते हुए एक pull request खोलता है। समीक्षा और merge के बाद, staging agent इसे एक मिनट में लागू करता है। production में promote करना एक दूसरा pull request है जो वही digest production directory में copy करता है। एक rollback `git revert` है।

## कब उपयोग करें

- आपका platform declarative विन्यास स्वीकार करता है और वर्तमान state रिपोर्ट करता है, जैसे Kubernetes और अधिकांश cloud control planes करते हैं।
- आप हर वातावरण में क्या चलता है इसका एक अकेला, समीक्षा योग्य, पलटने योग्य record चाहते हैं।
- आप कई clusters या वातावरण प्रबंधित करते हैं और उन्हें प्रति-लक्ष्य pipelines के बिना अभिसरित होना है।
- आप CI सिस्टमों से production credentials हटाना चाहते हैं।
- manual बदलावों से भटकाव ने incidents पैदा किए हैं और आप चाहते हैं कि यह स्वचालित रूप से पता लगाया और ठीक किया जाए।

## कब उपयोग न करें

- जब लक्ष्य सिस्टम केवल imperative है, वर्तमान state पढ़ने या declarative रूप से लागू करने का कोई तरीक़ा नहीं; आप एक नाज़ुक अनुवाद परत लिखते रह जाएँगे।
- उन बदलावों के लिए जिन्हें runtime पर गणना करना होता है या जो लगातार बदलते हैं (autoscaler replica गिनतियाँ, उत्पन्न passwords)। उन fields को सामंजस्य से बाहर रखें या उन्हें कहीं और प्रबंधित करें।
- डेटाबेस schema migrations और दूसरे क्रमित, एक-तरफ़ा operations के लिए। सामंजस्य loops idempotent, अभिसारी बदलाव मानते हैं; migrations को एक अनुक्रमित उपकरण चाहिए, अक्सर [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) के साथ।
- जब आपकी टीम अभी Git को स्वस्थ नहीं रख सकती: लंबी जीवित branches, असमीक्षित merges, और इतिहास में secrets पूरे मॉडल को कमज़ोर करते हैं।
- एक host पर एक अकेली छोटी सर्विस के लिए, जहाँ agent और repository layout बचत से अधिक लागत लेते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| Git इतिहास हर बदलाव का एक पूर्ण, श्रेय योग्य record है | Git में वांछित state उतनी ही अच्छी है जितनी इसके आसपास की समीक्षा प्रक्रिया |
| rollback `git revert` है | secrets को अतिरिक्त तंत्र चाहिए (sealed या external secrets) |
| भटकाव निरंतर पता लगाया और ठीक किया जाता है | स्वचालित सुधार वैध आपातकालीन बदलावों से लड़ सकता है |
| CI को अब production credentials नहीं चाहिए | कई वातावरणों में repository संरचना जटिल हो जाती है |
| वही तंत्र किसी भी संख्या के clusters प्रबंधित करता है | feedback अतुल्यकालिक है; “merged” “स्वस्थ” के समान नहीं |

केंद्रीय तनाव नियंत्रण और तात्कालिकता के बीच है। GitOps ज़ोर देता है कि हर बदलाव Git से गुज़रे, जो आपको समीक्षा, इतिहास, और अभिसरण देता है, लेकिन उस engineer को धीमा करता है जो एक incident के दौरान अभी एक मान बदलना चाहता है। अधिकांश टीमें एक दस्तावेज़ित break-glass पथ की अनुमति देकर इसे संभालती हैं: एक application के लिए सामंजस्य रोकें, आपातकालीन बदलाव करें, फिर इसे Git में commit करें और फिर से शुरू करें। अगर break-glass पथ नियमित बन जाता है, तो आप एक अस्पष्ट सत्य स्रोत पर वापस हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **application कोड को विन्यास से अलग करें।** एक समर्पित विन्यास repository, या एक स्पष्ट रूप से अलग directory, deployment इतिहास को पठनीय रखता है और आपको अलग अनुमतियाँ देने देता है।
- **digest द्वारा पिन करें।** container images को एक अपरिवर्तनीय digest द्वारा संदर्भित करें, `latest` जैसे एक परिवर्तनीय tag द्वारा नहीं, ताकि commit पूरी तरह तय करे कि क्या चलता है। यह स्वाभाविक रूप से [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) के साथ जुड़ता है।
- **pull request द्वारा promote करें।** वातावरणों को directories या overlays के रूप में मॉडल करें और एक से अगले में एक संस्करण copy करके promote करें। लंबी जीवित प्रति-वातावरण branches से बचें, जो अलग भटकती हैं; [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) विन्यास पर भी लागू होता है।
- **secrets को अलग से संभालें।** encrypted secrets को Git में संग्रहीत करें या एक बाहरी store संदर्भित करें; [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- **स्वास्थ्य रिपोर्ट करें, केवल sync नहीं।** एक संसाधन Git से मेल खा सकता है और फिर भी crash-loop कर सकता है। अच्छे agents sync status और स्वास्थ्य दोनों रिपोर्ट करते हैं।
- **दूसरों के स्वामित्व वाले fields अनदेखा करें।** autoscalers, admission webhooks, और controllers भी fields लिखते हैं; agent को उन्हें अनदेखा करने के लिए विन्यस्त करें, वरना यह डोलता रहेगा।
- **merge से पहले सत्यापित करें।** pull requests में schema सत्यापन, नीति जाँचें, और एक rendered diff चलाएँ, क्योंकि merge ही deploy है।
- **जानें कि GitOps कहाँ बैठता है।** [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) कोड में infrastructure परिभाषित करने का व्यापक विचार है; GitOps इसके लिए एक संचालन मॉडल है, सत्य के स्रोत के रूप में Git और pull-आधारित निरंतर सामंजस्य द्वारा परिभाषित। merge पर `terraform apply` चलाने वाली एक pipeline एक Git workflow के साथ IaC है, लेकिन निरंतर सामंजस्य के बिना यह OpenGitOps सिद्धांतों को पूरा नहीं करती।

## ज्ञात उपयोग

- आर्गो सीडी, एक CNCF graduated project, Git से Kubernetes applications का सामंजस्य करता है और sync और स्वास्थ्य status दिखाता है।
- फ़्लक्स, भी एक CNCF graduated project, Kubernetes के लिए GitOps controllers प्रदान करता है और Weaveworks में उत्पन्न हुआ।
- वीववर्क्स ने 2017 में यह शब्द गढ़ा, यह वर्णन करते हुए कि यह अपनी Kubernetes-आधारित सर्विस कैसे संचालित करता था।
- कुबेरनेटीज़ controllers स्वयं अकेले संसाधनों के स्तर पर वही देखो, diff करो, कार्य करो loop का पालन करते हैं।

## संबंधित पैटर्न

- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): नींव; GitOps प्राधिकरण के रूप में Git और pull-आधारित निरंतर सामंजस्य जोड़ता है।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): pull requests पर स्वचालित जाँचें और admission नियंत्रण जो ख़राब बदलावों को Git और cluster से बाहर रखते हैं।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): GitOps घोषित करता है कि कौन सा अपरिवर्तनीय artifact चलना चाहिए; platform बदलता है, संपादित नहीं करता।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): pull request द्वारा promotion एक artifact digest को वातावरणों से गुज़ारता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): GitOps में pipeline एक deploy command के बजाय एक commit पर समाप्त होती है।
- [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/): GitOps अंतिम चरण को स्वचालित करने का एक तरीक़ा है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): Git इतिहास परिचालन बदलावों के लिए एक प्रदान करता है।

## संदर्भ और आगे पढ़ने के लिए

- OpenGitOps, “GitOps Principles v1.0.0”, Cloud Native Computing Foundation। <https://opengitops.dev/>
- Alexis Richardson, “GitOps: Operations by Pull Request”, Weaveworks blog, 2017। वह post जिसने यह शब्द प्रस्तुत किया।
- Billy Yuen, Alexander Matyushentsev, Todd Ekenstam, और Jesse Suen, *GitOps and Kubernetes: Continuous Deployment with Argo CD, Jenkins X, and Flux*, Manning, 2021। <https://www.manning.com/books/gitops-and-kubernetes>
- Argo CD दस्तावेज़ीकरण। <https://argo-cd.readthedocs.io/en/stable/>
- Flux दस्तावेज़ीकरण। <https://fluxcd.io/>
- Kubernetes दस्तावेज़ीकरण, “Controllers”। <https://kubernetes.io/docs/concepts/architecture/controller/>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, दूसरा संस्करण, O'Reilly Media, 2020।
- Wikipedia, “GitOps”। <https://en.wikipedia.org/wiki/GitOps>

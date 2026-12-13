import { AiConfig, RANK_META, TaxonNode } from '../types/taxonomy';
import { getCachedAiNote, setCachedAiNote } from './cacheDb';

export interface AiPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  note: string;
}

export const DOMESTIC_AI_PRESETS: AiPreset[] = [
  {
    id: 'deepseek',
    label: 'DeepSeek（国内直连推荐）',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    note: '国内毫秒直连，海洋分类拉丁名与冷门科普准确度高',
  },
  {
    id: 'qwen',
    label: '通义千问 Qwen（阿里云国内直连）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    note: '阿里云百炼兼容接口，国内稳定直连',
  },
  {
    id: 'kimi',
    label: 'Kimi / Moonshot（国内直连）',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    note: '月之暗面开放平台接口，国内直连',
  },
  {
    id: 'glm',
    label: '智谱 GLM（国内直连）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    note: '智谱清言开放接口，glm-4-flash 响应极快',
  },
  {
    id: 'gemini-openai',
    label: 'Google Gemini（需代理或自定义网关）',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    note: 'OpenAI 兼容端点，可替换为你的自建反代域名实现国内直连',
  },
];

export async function generateNaturalistMonograph(
  node: TaxonNode,
  lineageNames: string[],
  config: AiConfig,
  englishHint?: string
): Promise<string> {
  const cached = await getCachedAiNote(node.id);
  if (cached) return cached;

  if (!config.apiKey.trim()) {
    throw new Error('请先在右上角「网络与AI博物官设置」中填入 API Key（支持 DeepSeek / 通义千问等国内直连模型）。');
  }

  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const rankName = RANK_META[node.rank]?.zh || node.rank;

  const prompt = `你是一位严谨又善于挖掘冷门生命奇迹的海洋博物学家。请针对以下海洋生物分类单元撰写一份精炼、准确、引人入胜的中文博物图鉴札记（约 240～320 字，分三小段，不要用 Markdown 标题井号）：

- 分类阶元：${rankName}
- 拉丁学名：${node.nameLatin} ${node.authorYear || ''}
- 当前已知中文/俗名：${node.nameZh}
- 完整分类路径：${lineageNames.join(' → ')}
${englishHint ? `- 权威英文文献参考摘要：${englishHint}` : ''}

请依次涵盖：
1. 【中文译名与形态鉴别】给出准确的中文名（若尚无公认中文名请根据拉丁词源给出合理的学术拟名并注明词源）及核心形态解剖特征；
2. 【栖息水层与生态习性】栖息海域、水深带、摄食或繁殖方式；
3. 【冷门演化看点】它在整个海洋生命树上最独特、最反常识或最值得关注的演化细节。`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model.trim() || 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content: '你是专业海洋分类学与深海博物志撰稿人，行文兼具达尔文航海手稿的质感与现代海洋生物学严谨性。',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
      max_tokens: 650,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`模型接口返回错误 (${res.status})：${errText.slice(0, 120) || '请检查 Base URL、Model 与 API Key'}`);
  }

  const json = await res.json();
  const content: string | undefined = json?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('模型未返回有效文本内容');
  }

  await setCachedAiNote(node.id, content);
  return content;
}

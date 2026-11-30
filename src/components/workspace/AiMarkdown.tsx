import React from 'react';
import Markdown from 'react-markdown';

type Node = { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: Node[] };
const unitSource = '(?:điểm phần trăm|sản phẩm|đơn hàng|triệu đồng|tỷ đồng|nghìn đồng|VNĐ|VND|USD|đồng|đơn|ngày|giờ|phút|lượt|khách|phiên|lần|triệu|tỷ|nghìn|%|₫|đ|x|×)';
const unitOnly = new RegExp(`^\\s*${unitSource}\\s*$`, 'iu');
const unitSuffix = new RegExp(`^[ \\u00a0\\u202f]*${unitSource}(?![\\p{L}\\p{N}_])`, 'iu');

// Work on rendered text nodes so links, code and Markdown syntax stay intact.
export function highlightAiNumbers() {
  return (tree: Node) => {
    const walk = (node: Node) => {
      if (['a', 'code', 'pre'].includes(node.tagName || '') || !node.children) return;
      // Join numeric emphasis with its unit, including Markdown such as **12**%.
      const joined: Node[] = [];
      for (const child of node.children) {
        const text = child.children?.every(c => c.type === 'text') ? child.children.map(c => c.value || '').join('') : undefined;
        const plain = ['strong', 'em'].includes(child.tagName || '') && text !== undefined && (/^[+−-]?\d[\d., \u00a0\u202f]*(?:%|x|×)?$/u.test(text) || unitOnly.test(text))
          ? {type: 'text', value: text} : child;
        const last = joined[joined.length - 1];
        if (plain.type === 'text' && last?.type === 'text') last.value = (last.value || '') + (plain.value || '');
        else joined.push({...plain});
      }
      node.children = joined;
      node.children = node.children.flatMap(child => {
        if (child.type !== 'text' || !child.value) { walk(child); return [child]; }
        const text = child.value;
        const out: Node[] = [];
        // Dates are consumed unchanged; numbers use either Vietnamese or English separators.
        const pattern = /\d{1,4}[/-]\d{1,2}(?:[/-]\d{2,4})?|[+−-]?\d+(?:[.,]\d+)*(?:[ \u00a0\u202f]\d{3})*/g;
        let offset = 0;
        for (const match of text.matchAll(pattern)) {
          const start = match.index!;
          let token = match[0];
          let end = start + token.length;
          if (/^\d+[/-]\d/.test(token)) continue;
          const unit = text.slice(end).match(unitSuffix)?.[0];
          if (unit) { token += unit; end += unit.length; }
          // Don't highlight digits embedded in SKU names, model IDs or headings like #1.
          if (/[\p{L}\p{N}_#]/u.test(text[start - 1] || '') || /[\p{L}_]/u.test(text[end] || '') && !/^(?:x|đ|₫)(?:\s|$|[.,;)])/i.test(text.slice(end))) continue;
          out.push({type:'text', value:text.slice(offset, start)});
          const nonzero = /[1-9]/.test(token);
          const color = !nonzero ? 'text-fg' : /^[−-]/.test(token) ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-400';
          out.push({type:'element', tagName:'strong', properties:{className:`font-bold ${color}`}, children:[{type:'text', value:token}]});
          offset = end;
        }
        out.push({type:'text', value:text.slice(offset)});
        return out;
      });
    };
    walk(tree);
  };
}

export function AiMarkdown({children}: {children: string}) {
  return <Markdown rehypePlugins={[highlightAiNumbers]}>{children}</Markdown>;
}

export function AiText({children}: {children: string}) {
  return <Markdown rehypePlugins={[highlightAiNumbers]} components={{p: ({children}) => <span>{children}</span>}}>{children}</Markdown>;
}

<?php
/**
 * Conservative HTML allow-list sanitizer for CMS-managed rich text.
 * Keeps basic editorial markup but drops scripts, event handlers, inline CSS,
 * embedded content and unsafe URL schemes. Falls back to escaped plain text
 * on hosts without ext-dom rather than returning unsanitized markup.
 */
function sanitize_page_html(string $html): string
{
    $allowedTags = [
        'a', 'b', 'blockquote', 'br', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'hr', 'i', 'img', 'li', 'ol', 'p', 's', 'span', 'strong', 'table', 'tbody',
        'td', 'th', 'thead', 'tr', 'u', 'ul',
    ];
    $dropWithContents = ['iframe', 'object', 'embed', 'script', 'style', 'svg', 'math', 'template', 'noscript'];

    if (!class_exists(DOMDocument::class)) {
        return htmlspecialchars($html, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    $previous = libxml_use_internal_errors(true);
    try {
        $document = new DOMDocument('1.0', 'UTF-8');
        $source = '<!doctype html><html><head><meta charset="UTF-8"></head><body><div id="devi-sanitize-root">'
            . $html . '</div></body></html>';
        if (!$document->loadHTML($source, LIBXML_NONET | LIBXML_HTML_NODEFDTD)) {
            return htmlspecialchars($html, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        }
        $root = $document->getElementById('devi-sanitize-root');
        if (!$root) {
            return htmlspecialchars($html, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        }

        $sanitizeChildren = function (DOMNode $parent) use (&$sanitizeChildren, $document, $allowedTags, $dropWithContents): void {
            $children = [];
            foreach ($parent->childNodes as $child) {
                $children[] = $child;
            }
            foreach ($children as $child) {
                if (!$child instanceof DOMElement) {
                    if ($child instanceof DOMComment) {
                        $parent->removeChild($child);
                    }
                    continue;
                }

                $tag = strtolower($child->tagName);
                if (in_array($tag, $dropWithContents, true)) {
                    $parent->removeChild($child);
                    continue;
                }
                if (!in_array($tag, $allowedTags, true)) {
                    $sanitizeChildren($child);
                    while ($child->firstChild) {
                        $parent->insertBefore($child->firstChild, $child);
                    }
                    $parent->removeChild($child);
                    continue;
                }

                $allowedAttributes = match ($tag) {
                    'a' => ['href', 'title', 'target', 'rel', 'class'],
                    'img' => ['src', 'alt', 'title', 'width', 'height', 'loading', 'class'],
                    'td', 'th' => ['colspan', 'rowspan', 'class'],
                    default => ['class'],
                };
                $attributes = [];
                foreach ($child->attributes as $attribute) {
                    $attributes[] = $attribute->name;
                }
                foreach ($attributes as $name) {
                    $value = trim($child->getAttribute($name));
                    if (!in_array(strtolower($name), $allowedAttributes, true)) {
                        $child->removeAttribute($name);
                        continue;
                    }
                    if ($name === 'class') {
                        $safeClass = preg_replace('/[^a-zA-Z0-9 _-]/', '', $value);
                        if ($safeClass === '') $child->removeAttribute($name);
                        else $child->setAttribute($name, substr($safeClass, 0, 160));
                    } elseif ($name === 'href' || $name === 'src') {
                        $scheme = strtolower((string) parse_url($value, PHP_URL_SCHEME));
                        $unsafe = $value === ''
                            || preg_match('/[\x00-\x20\x7f]/', $value)
                            || str_starts_with($value, '//')
                            || str_starts_with($value, '\\')
                            || ($scheme !== '' && !in_array($scheme, ['http', 'https', 'mailto', 'tel'], true))
                            || ($name === 'src' && in_array($scheme, ['mailto', 'tel'], true));
                        if ($unsafe) $child->removeAttribute($name);
                    } elseif ($name === 'target' && !in_array($value, ['_blank', '_self'], true)) {
                        $child->removeAttribute($name);
                    } elseif (in_array($name, ['width', 'height', 'colspan', 'rowspan'], true)
                        && (!ctype_digit($value) || (int) $value < 1 || (int) $value > 4000)) {
                        $child->removeAttribute($name);
                    } elseif ($name === 'loading' && !in_array($value, ['lazy', 'eager'], true)) {
                        $child->removeAttribute($name);
                    } elseif ($name === 'rel') {
                        $child->setAttribute($name, 'noopener noreferrer');
                    }
                }
                if ($tag === 'a' && $child->getAttribute('target') === '_blank') {
                    $child->setAttribute('rel', 'noopener noreferrer');
                }
                $sanitizeChildren($child);
            }
        };

        $sanitizeChildren($root);
        $clean = '';
        foreach ($root->childNodes as $child) {
            $clean .= $document->saveHTML($child);
        }
        return $clean;
    } finally {
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
    }
}

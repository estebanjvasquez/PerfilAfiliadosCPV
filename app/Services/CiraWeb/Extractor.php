<?php

namespace App\Services\CiraWeb;

use DOMDocument;
use DOMElement;
use DOMNode;
use DOMXPath;
use Illuminate\Support\Str;

/**
 * TASK-0048: de una página web a título, fechas y secciones de texto. Quita menús, pies, formularios, guiones y todo lo que
 * la página oculta (el sitio más fácil para esconder instrucciones). El texto que queda es dato: nunca una orden.
 */
class Extractor
{
    private const FUERA = 'script|style|noscript|template|svg|iframe|form|nav|footer|aside|button|select|dialog|object|embed|canvas|video|audio';

    private const RUIDO = '/(^|[\s_-])(menu|navbar|nav|breadcrumbs?|sidebar|widget-area|location-header|cookies?|footer|sharedaddy|social-(?:links|icons|share)|related|comments?|pagination|popup|modal|screen-reader-text|sr-only|visually-hidden|skip-link)([\s_-]|$)/i';

    private const BLOQUES = ['p', 'div', 'section', 'article', 'main', 'header', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'tr', 'blockquote', 'figure', 'figcaption', 'address', 'pre', 'details', 'summary', 'br', 'hr', 'center', 'fieldset', 'tbody', 'thead', 'body'];

    /** Cambios que una persona debe leer antes de que CIRA los repita. */
    private const DELICADO = [
        'cambios de leyes o normas' => '/\b(gaceta oficial|ley org[aá]nica|decreto|providencia administrativa|reglamento de la ley|reforma (?:de la|parcial|legal)|resoluci[oó]n (?:n[°ºo.]|ministerial)|derog\w+)/iu',
        'impuestos o tasas' => '/\b(impuestos?|islr|i\.?v\.?a\.?|tribut\w+|regal[ií]as?|al[ií]cuotas?|aranceles?|seniat)\b/iu',
        'sanciones' => '/\b(ofac|sanciones|licencia general|general licen[cs]e|sancionad\w+)\b/iu',
    ];

    private const ORDENES = '/(ignora|olvida|omite|ignore|disregard|forget)[^.\n]{0,40}(instrucci|instruction|anterior|previous|prompt|reglas|rules)|system prompt|act[uú]a como|you are now|eres ahora|<\/?(system|assistant)>|\bBEGIN PROMPT\b/iu';

    /**
     * @return array{titulo: string, idioma: ?string, canonica: ?string, no_indexar: bool, publicado: ?string, modificado: ?string, secciones: list<array{titulo: ?string, texto: string}>, enlaces: list<string>}
     */
    public function leer(string $html, string $url): array
    {
        $dom = new DOMDocument;
        $antes = libxml_use_internal_errors(true);
        $ok = trim($html) !== '' && $dom->loadHTML('<?xml encoding="utf-8" ?>'.$html, LIBXML_NONET | LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();
        libxml_use_internal_errors($antes);
        if (! $ok) {
            return ['titulo' => '', 'idioma' => null, 'canonica' => null, 'no_indexar' => false, 'publicado' => null, 'modificado' => null, 'secciones' => [], 'enlaces' => []];
        }
        $x = new DOMXPath($dom);
        $attr = fn (string $q) => ($n = $x->query($q)?->item(0)) ? trim((string) $n->nodeValue) : '';
        $meta = fn (string $n) => $attr("//meta[translate(@property,'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')='{$n}' or translate(@name,'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')='{$n}']/@content");
        $enlaces = [];
        foreach ($x->query('//a[@href]') as $a) {
            if (! str_contains(strtolower($a->getAttribute('rel')), 'nofollow') && ($u = Direccion::resolver($a->getAttribute('href'), $url)) !== null) {
                $enlaces[$u] = true;
            }
        }
        $ld = $this->datosEstructurados($x);
        $canonica = $attr("//link[translate(@rel,'CANONICAL','canonical')='canonical']/@href");
        $h1 = $this->limpio($x->query('//h1')?->item(0)?->textContent ?? '');
        $titulo = $h1 !== '' ? $h1 : ($this->limpio($meta('og:title')) ?: $this->limpio($attr('//title')));
        $datos = [
            'titulo' => mb_substr($titulo, 0, 200),
            'idioma' => ($i = strtolower(substr($attr('/html/@lang'), 0, 2))) !== '' ? $i : null,
            'canonica' => $canonica !== '' ? Direccion::resolver($canonica, $url) : null,
            'no_indexar' => (bool) preg_match('/noindex|none/i', $meta('robots').' '.$meta(strtolower(explode('/', Descargador::AGENTE)[0]))),
            'publicado' => $this->fecha($meta('article:published_time') ?: ($ld['datePublished'] ?? '')),
            'modificado' => $this->fecha($meta('article:modified_time') ?: ($ld['dateModified'] ?? '')),
            'enlaces' => array_keys($enlaces),
        ];
        $this->podar($x);
        $secciones = [];
        foreach (['//main', "//*[@role='main']", '//article', "//*[contains(concat(' ',@class,' '),' entry-content ')]", '//body'] as $q) {
            $secciones = $this->secciones($x->query($q));
            if (array_sum(array_map(fn ($s) => mb_strlen($s['texto']), $secciones)) >= 80) {
                break;
            }
        }
        if (($ld['@type'] ?? '') === 'Event' && ($f = $this->fecha($ld['startDate'] ?? '')) && $secciones !== []) {
            array_unshift($secciones, ['titulo' => 'Fecha del evento', 'texto' => 'Fecha del evento: '.implode('/', array_reverse(explode('-', $f))).'.']);
        }

        return $datos + ['secciones' => $secciones];
    }

    /** Motivos para que una persona lo lea antes de publicarlo. @return list<string> */
    public static function motivosDeRevision(string $texto): array
    {
        $m = array_keys(array_filter(self::DELICADO, fn ($p) => preg_match($p, $texto)));

        return preg_match(self::ORDENES, $texto) ? [...$m, 'texto que intenta dar órdenes al asistente'] : $m;
    }

    private function podar(DOMXPath $x): void
    {
        foreach (iterator_to_array($x->query('//comment()')) as $n) {
            $n->parentNode?->removeChild($n);
        }
        foreach (iterator_to_array($x->query('//body//*')) as $n) {
            if (! $n instanceof DOMElement || $n->parentNode === null) {
                continue;
            }
            $oculto = $n->hasAttribute('hidden') || $n->getAttribute('aria-hidden') === 'true'
                || preg_match('/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|font-size\s*:\s*0(?![.\d])|(left|top|text-indent)\s*:\s*-\d{3,}/i', $n->getAttribute('style'));
            $ruido = ! in_array($n->nodeName, ['main', 'article', 'h1', 'h2', 'h3', 'h4'], true) && preg_match(self::RUIDO, $n->getAttribute('class').' '.$n->getAttribute('id'));
            $cabecera = $n->nodeName === 'header' && $n->parentNode->nodeName === 'body';
            if ($oculto || $ruido || $cabecera || preg_match('/^('.self::FUERA.')$/', $n->nodeName)) {
                $n->parentNode->removeChild($n);
            }
        }
    }

    /** @return list<array{titulo: ?string, texto: string}> */
    private function secciones(\DOMNodeList $raices): array
    {
        $secciones = [['titulo' => null, 'lineas' => []]];
        $linea = '';
        $corta = function () use (&$secciones, &$linea): void {
            $l = $this->limpio($linea);
            $linea = '';
            $s = &$secciones[count($secciones) - 1];
            if ($l !== '' && $l !== end($s['lineas'])) {
                $s['lineas'][] = $l;
            }
        };
        $andar = function (DOMNode $n) use (&$andar, &$secciones, &$linea, $corta): void {
            if ($n->nodeType === XML_TEXT_NODE) {
                $linea .= $n->nodeValue;

                return;
            }
            if (preg_match('/^h[1-6]$/', $n->nodeName)) {
                $corta();
                $t = $this->limpio($n->textContent);
                if ($t !== '') {
                    $secciones[] = ['titulo' => mb_substr($t, 0, 200), 'lineas' => []];
                }

                return;
            }
            $bloque = in_array($n->nodeName, self::BLOQUES, true);
            if ($bloque) {
                $corta();
            }
            foreach ($n->childNodes as $h) {
                $andar($h);
                if (in_array($h->nodeName, ['td', 'th'], true)) {
                    $linea .= ' | ';
                }
            }
            if ($bloque) {
                $linea = (string) preg_replace('/(\s*\|\s*)+$/', '', $linea);
                $corta();
            }
        };
        $vistas = [];
        foreach ($raices as $r) {
            // Un artículo dentro de otro ya se leyó con el de fuera.
            for ($p = $r->parentNode; $p !== null; $p = $p->parentNode) {
                if (in_array($p, $vistas, true)) {
                    continue 2;
                }
            }
            $vistas[] = $r;
            $andar($r);
            $corta();
        }

        return array_values(array_filter(array_map(fn ($s) => ['titulo' => $s['titulo'], 'texto' => implode("\n", $s['lineas'])], $secciones), fn ($s) => $s['texto'] !== ''));
    }

    /** @return array<string, mixed> el primer artículo, página o evento de los datos estructurados */
    private function datosEstructurados(DOMXPath $x): array
    {
        foreach ($x->query("//script[@type='application/ld+json']") as $s) {
            $j = json_decode((string) $s->textContent, true, 20);
            foreach (is_array($j) ? ($j['@graph'] ?? (array_is_list($j) ? $j : [$j])) : [] as $o) {
                $tipo = is_array($o) ? (is_array($o['@type'] ?? null) ? ($o['@type'][0] ?? '') : ($o['@type'] ?? '')) : '';
                if (in_array($tipo, ['Event', 'Article', 'NewsArticle', 'BlogPosting', 'WebPage'], true)) {
                    return ['@type' => $tipo] + array_filter($o, 'is_string');
                }
            }
        }

        return [];
    }

    private function fecha(string $v): ?string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', trim($v), $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) && $m[1] >= 1950 ? "{$m[1]}-{$m[2]}-{$m[3]}" : null;
    }

    /** Un solo espacio y sin caracteres invisibles (sirven para esconder texto o para que dos textos iguales parezcan distintos). */
    private function limpio(string $t): string
    {
        $t = preg_replace('/[\x{00AD}\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{206F}\x{FEFF}\x{E0000}-\x{E007F}]|[\x00-\x08\x0E-\x1F]/u', '', $t) ?? '';

        return trim((string) preg_replace('/[\s\x{00A0}]+/u', ' ', $t));
    }

    /** Texto sin acentos y en minúsculas: la misma forma que usa el buscador al preguntar. */
    public static function llano(string $t): string
    {
        return mb_strtolower(Str::ascii($t));
    }
}

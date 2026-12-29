<div class="grid gap-4 text-sm">
    <div class="text-gray-500" style="overflow-wrap: anywhere">{{ $d->url_canonica }}</div>
    @foreach (['pendiente' => 'Texto que espera revisión', 'vigente' => 'Texto que CIRA puede citar'] as $k => $rotulo)
        @if ($v = $d->{$k})
            <section>
                <h3 class="font-semibold">{{ $rotulo }}</h3>
                <div class="text-gray-500">Versión {{ $v->n }}{{ $v->publicado ? ' · publicada en el sitio el '.$v->publicado->format('d/m/Y') : '' }}{{ $v->motivos ? ' · revisar: '.implode(', ', $v->motivos) : '' }}</div>
                @foreach ($v->fragmentos as $f)
                    <div class="mt-2 rounded-lg border border-gray-200 dark:border-white/10 p-3">
                        @if ($f->seccion)<strong>{{ $f->seccion }}</strong>@endif
                        <div style="white-space: pre-line">{{ $f->texto }}</div>
                    </div>
                @endforeach
            </section>
        @endif
    @endforeach
</div>

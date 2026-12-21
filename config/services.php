<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'mailgun' => [
        'domain' => env('MAILGUN_DOMAIN'),
        'secret' => env('MAILGUN_SECRET'),
        'endpoint' => env('MAILGUN_ENDPOINT', 'api.mailgun.net'),
        'scheme' => 'https',
    ],

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'turnstile' => [
        'site_key' => env('TURNSTILE_SITE_KEY'),
        'secret_key' => env('TURNSTILE_SECRET_KEY'),
    ],

    // Worker de embeddings de la taxonomia CPV (repo aparte perfilafiliados-mcp), Fase MCP-1 de
    // docs/taxonomia/plan_mcp_cira.md. token debe coincidir con el secret EMBED_TOKEN del Worker.
    'mcp' => [
        'embed_url' => env('MCP_EMBED_URL'),
        'embed_token' => env('MCP_EMBED_TOKEN'),
    ],

    // TASK-0041: configurador del buscador de CIRA Test. URL base del Worker y token propio del panel; si faltan,
    // se usan los de los embeddings (`mcp`).
    'cira_config' => [
        'url' => env('CIRA_CONFIG_URL'),
        'token' => env('CIRA_CONFIG_TOKEN'),
    ],

];

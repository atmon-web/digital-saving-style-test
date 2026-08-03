# Remove the bilingual result subtitle

Date: 2026-08-03

## Goal

Remove the secondary translated profile name shown directly below the main profile name on the public result page. This applies to all 16 saving profiles in both supported languages.

## Scope

- Update the shared `ProfileHero` result component so it renders only the profile name for the active language.
- Let the subtitle space collapse naturally; do not leave an empty placeholder or fixed gap.
- Preserve the profile code, tagline, description, illustration, dimension results, recommendations, and all other result-page content.
- Preserve bilingual profile data and the admin editing interface.
- Do not change the share image/card or the neighbouring-profile card.

## Behaviour

- Chinese result page: show only the Chinese profile name as the main heading; do not show the English profile name beneath it.
- English result page: show only the English profile name as the main heading; do not show the Chinese profile name beneath it.
- Language switching continues to replace the main heading with the selected language while leaving calculated result data unchanged.

## Implementation

Remove the alternate-language name lookup and its paragraph from `ProfileHero`. Because all 16 profiles use this shared component, one focused change covers every result type without modifying profile data.

## Testing

- Update result-page component tests to assert that the active-language heading remains present.
- Assert that the alternate-language name is absent in both Chinese and English views.
- Run the complete automated test suite and a production build.

## Acceptance criteria

1. No alternate-language profile name appears below the main result heading for any profile.
2. The main heading still follows the selected language.
3. No other result-page, share-card, neighbouring-profile, admin, or content-data behaviour changes.

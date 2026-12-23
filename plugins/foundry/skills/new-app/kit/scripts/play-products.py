"""Create this app's Google Play products from store/products.json. Safe to re-run.

Creates what is missing and activates it. It never changes the price of a product that already exists and never
deletes anything: price changes on live products are the owner's, in Play Console.

store/products.json (prices in USD; Play converts them for every country):
  [{"id": "<slug>_pro", "type": "onetime", "title": "<App> Pro", "description": "...", "usd": 9.99},
   {"id": "<slug>_plus", "type": "subscription", "title": "...", "description": "...", "benefits": ["..."],
    "plans": [{"id": "monthly", "period": "P1M", "usd": 2.99, "trialDays": 7}, {"id": "yearly", "period": "P1Y", "usd": 19.99}]}]

Usage:
  python3 scripts/play-products.py --dry-run     # prints the plan; checks Play when the key is present
  python3 scripts/play-products.py [--key PATH]
Needs the app to exist in Play Console and the shared service account to have "Manage store presence" for it.
"""
import argparse, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from play_api import DEFAULT_KEY, ROOT, Client, base_url, money, package_name, token


def plan(products, existing):
    for p in products:
        if p['id'] in existing:
            yield p, 'exists: left as it is (prices are never changed here)'
        elif p['type'] == 'onetime':
            yield p, f"create one-time product at ${p['usd']:.2f}, then activate"
        else:
            plans = ', '.join(f"{b['id']} ${b['usd']:.2f}/{b['period']}" + (f" +{b['trialDays']}d trial" if b.get('trialDays') else '')
                              for b in p['plans'])
            yield p, f'create subscription ({plans}), then activate'


class Play:
    def __init__(self, client, pkg):
        self.c, self.pkg, self.b = client, pkg, base_url(pkg)

    def existing(self):
        subs = self.c.call('GET', f'{self.b}/subscriptions').get('subscriptions', [])
        once = self.c.call('GET', f'{self.b}/oneTimeProducts').get('oneTimeProducts', [])
        return {p['productId'] for p in subs + once}

    def convert(self, usd):
        r = self.c.call('POST', f'{self.b}/pricing:convertRegionPrices', {'price': money(usd)})
        return r['convertedRegionPrices'], r['convertedOtherRegionsPrice'], f"regionsVersion.version={r['regionVersion']['version']}"

    def onetime(self, p):
        regions, other, rv = self.convert(p['usd'])
        # Google spells the path onetimeproducts for PATCH but oneTimeProducts for batchUpdateStates.
        self.c.call('PATCH', f"{self.b}/onetimeproducts/{p['id']}?allowMissing=true&updateMask=listings,purchaseOptions&{rv}", {
            'packageName': self.pkg, 'productId': p['id'],
            'listings': [{'languageCode': 'en-US', 'title': p['title'], 'description': p['description']}],
            'purchaseOptions': [{
                'purchaseOptionId': 'buy',
                'buyOption': {'legacyCompatible': True, 'multiQuantityEnabled': False},
                'regionalPricingAndAvailabilityConfigs': [
                    {'regionCode': c, 'price': v['price'], 'availability': 'AVAILABLE'} for c, v in regions.items()],
                'newRegionsConfig': {'usdPrice': other['usdPrice'], 'eurPrice': other['eurPrice'], 'availability': 'AVAILABLE'},
            }],
        })
        self.c.call('POST', f'{self.b}/oneTimeProducts/{p["id"]}/purchaseOptions:batchUpdateStates', {'requests': [{
            'activatePurchaseOptionRequest': {'packageName': self.pkg, 'productId': p['id'], 'purchaseOptionId': 'buy'}}]})

    def subscription(self, p):
        base_plans, rv = [], ''
        for bp in p['plans']:
            regions, other, rv = self.convert(bp['usd'])
            base_plans.append({
                'basePlanId': bp['id'],
                'autoRenewingBasePlanType': {
                    'billingPeriodDuration': bp['period'], 'gracePeriodDuration': 'P3D', 'accountHoldDuration': 'P30D',
                    'resubscribeState': 'RESUBSCRIBE_STATE_ACTIVE',
                    'prorationMode': 'SUBSCRIPTION_PRORATION_MODE_CHARGE_ON_NEXT_BILLING_DATE'},
                'regionalConfigs': [{'regionCode': c, 'newSubscriberAvailability': True, 'price': v['price']} for c, v in regions.items()],
                'otherRegionsConfig': {'usdPrice': other['usdPrice'], 'eurPrice': other['eurPrice'], 'newSubscriberAvailability': True},
            })
        sub = self.c.call('POST', f"{self.b}/subscriptions?productId={p['id']}&{rv}", {
            'packageName': self.pkg, 'productId': p['id'],
            'listings': [{'languageCode': 'en-US', 'title': p['title'], 'description': p['description'],
                          'benefits': p.get('benefits', [])}],
            'basePlans': base_plans,
        })
        regions = [c['regionCode'] for c in sub['basePlans'][0]['regionalConfigs']]
        for bp in p['plans']:
            path = f"{self.b}/subscriptions/{p['id']}/basePlans/{bp['id']}"
            ids = {'packageName': self.pkg, 'productId': p['id'], 'basePlanId': bp['id']}
            self.c.call('POST', f'{path}:activate', ids)
            if bp.get('trialDays'):
                self.c.call('POST', f'{path}/offers?offerId=free-trial&{rv}', {**ids, 'offerId': 'free-trial',
                    'phases': [{'recurrenceCount': 1, 'duration': f"P{bp['trialDays']}D",
                                'regionalConfigs': [{'regionCode': c, 'free': {}} for c in regions],
                                'otherRegionsConfig': {'free': {}}}],
                    'regionalConfigs': [{'regionCode': c, 'newSubscriberAvailability': True} for c in regions],
                    'otherRegionsConfig': {'otherRegionsNewSubscriberAvailability': True},
                    'targeting': {'acquisitionRule': {'scope': {'anySubscriptionInApp': {}}}}})
                self.c.call('POST', f'{path}/offers/free-trial:activate', {**ids, 'offerId': 'free-trial'})


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--products', default=ROOT / 'store' / 'products.json')
    ap.add_argument('--app-json', default=ROOT / 'app.json')
    ap.add_argument('--key', default=DEFAULT_KEY)
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()

    products = json.loads(Path(a.products).read_text())
    pkg = package_name(a.app_json)
    play = None
    if Path(a.key).expanduser().exists():
        play = Play(Client(token(a.key)), pkg)
    elif not a.dry_run:
        token(a.key)  # exits with the missing-key message
    existing = play.existing() if play else set()

    print(f'{pkg}' + ('' if play else ' (no key: not checked against Play)'))
    for p, action in plan(products, existing):
        print(f"  {p['id']}: {action}")
    if a.dry_run:
        return
    for p, action in plan(products, existing):
        if action.startswith('exists'):
            continue
        (play.onetime if p['type'] == 'onetime' else play.subscription)(p)
        print(f"  {p['id']}: created and active")


if __name__ == '__main__':
    main()

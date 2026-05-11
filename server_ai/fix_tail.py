# Final cleanup script for dataset.csv
with open('dataset.csv', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Keep only the first 1000 lines (including header)
# Wait, 1000 lines total means lines[0] to lines[999]
clean_lines = lines[:1001]

helpers = [
    '"Kumusta Aqua, tabang palihog.",greeting\n',
    '"Good morning, may kailangan akong itanong.",greeting\n',
    '"Maayong buntag, Aqua.",greeting\n',
    '"How can I pay my bill via GCash?",payment_inquiry\n',
    '"Saan pwedeng magbayad ng bill?",payment_inquiry\n',
    '"Hain pwedeng makabayad sa bill?",payment_inquiry\n',
    '"I want to talk to the manager.",reach_admin\n',
    '"Gusto ko makausap ang admin.",reach_admin\n',
    '"Gusto ko makig-istorya sa manager.",reach_admin\n',
    '"Salamat kaayo sa imong tabang!",gratitude\n',
    '"Thank you so much, Aqua!",gratitude\n',
    '"Maraming salamat sa tulong mo.",gratitude\n',
    '"Is there a problem with the internet in Sumpong?",unrelated_internet\n',
    '"Way internet diri sa Casisang, kaila mo sa Converge?",unrelated_internet\n'
]

with open('dataset.csv', 'w', encoding='utf-8') as f:
    f.writelines(clean_lines + helpers)

print("Dataset finalized with 1015 clean lines.")

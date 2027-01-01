const ref = (key, label, group) => [key,label,"@"+group];
const option = (key,label,values) => [key,label,values];
const amount = (key,label) => [key,label,"money"];
const number = (key,label) => [key,label,"number"];
const check = (key,label) => [key,label,"checkbox"];
const date = (key,label) => [key,label,"date"];
const order = ref("id","Order","orders");
const stock = ref("id","Stock location","stock");
const methods = [ref("shipping","Shipping method","shipping"),ref("method","Payment method","methods")];

export const workflows = {
  orders:[
    ["requestStatus","Review customization request",[ref("id","Request","customRequests"),option("status","Status",["Received","Reviewing","Quoted","Closed"])]],
    ["order","Record order",[["customer","Customer"],["email","Email","email"],["product","Product"],number("quantity","Quantity"),amount("subtotal","Subtotal (BDT)"),...methods,["code","Discount code"]]],
    ["fulfillment","Manage fulfillment",[order,option("status","Fulfillment status",["Pending","Packed","Shipped","Delivered","Cancelled","Returned"]),["tracking","Tracking reference"]],true],
    ["payment","Confirm payment or record refund",[order,option("status","Payment status",["Paid","Refunded"]),["reference","Payment reference"]],true]
  ],
  inventory:[
    ["stock","Set up stock location",[["sku","SKU"],["location","Location"],number("threshold","Low-stock threshold")]],
    ["adjustment","Adjust stock",[stock,number("onHand","On-hand change"),number("reserved","Reserved change"),["reason","Reason"]],true],
    ["supplier","Add or edit supplier",[ref("id","Existing supplier","suppliers"),["name","Name"],["email","Email","email"],["phone","Phone"]]],
    ["purchase","Create purchase order",[ref("supplier","Supplier","suppliers"),ref("stock","Stock location","stock"),["reference","Purchase order reference"],number("quantity","Quantity")]],
    ["receipt","Receive stock",[ref("id","Purchase order","purchases"),["reference","Receipt reference"],number("quantity","Quantity this receipt")],true]
  ],
  wholesale:[
    ["buyer","Record buyer application",[["name","Company"],["email","Email","email"]]],
    ["review","Review buyer",[ref("id","Buyer","buyers"),option("status","Decision",["Pending","Approved","Declined"])]],
    ["priceList","Add or edit wholesale price",[ref("id","Existing item","priceList"),["name","Product"],["sku","SKU"],number("minimum","Minimum quantity"),amount("price","Unit price (BDT)")]],
    ["quote","Prepare quote",[ref("buyer","Approved buyer","buyers"),ref("item","Price list item","priceList"),number("quantity","Quantity")]],
    ["quoteStatus","Update quote",[ref("id","Quote","quotes"),option("status","Status",["Draft","Sent","Accepted","Declined"])]],
    ["convert","Convert accepted quote",[ref("id","Quote","quotes"),...methods],true]
  ],
  promotions:[
    ["article","Add or edit blog or policy page",[ref("id","Existing page","articles"),["slug","URL slug"],["title","Page title"],["body","Page content","textarea"],check("published","Publish")]],
    ["discount","Add or edit discount",[ref("id","Existing discount","discounts"),["code","Code"],option("kind","Type",["fixed","percent","shipping"]),amount("value","Fixed BDT or percentage"),number("limit","Redemption limit (0 unlimited)"),date("start","Starts"),date("end","Ends"),check("enabled","Active")]],
    ["banner","Create or edit banner",[ref("id","Existing banner","banners"),["title","Title (English)"],["message","Message (English)"],["titleBn","Title (Bangla)"],["messageBn","Message (Bangla)"],ref("imageProduct","Banner image from product gallery","products"),["code","Linked code"],date("start","Starts"),date("end","Ends"),check("enabled","Published")]]
  ],
  payments:[
    ["cod","Cash on delivery",[check("enabled","Enabled")]],
    ["method","Manual payment method",[ref("id","Existing payment method","methods"),["name","Name"],["receiving","Receiving details"],["instructions","Instructions"],check("enabled","Enabled")]],
    ["shipping","Shipping method",[ref("id","Existing shipping method","shipping"),["name","Name"],amount("charge","Charge (BDT)"),check("free","Free delivery"),check("enabled","Enabled")]]
  ],
  catalog:[
    ["products","Add or edit product",[ref("id","Existing product","products"),["name","Name (English)"],["category","Product category"],["description","Short description (English)","textarea"],["nameBn","Name (Bangla)"],["descriptionBn","Short description (Bangla)","textarea"],["details","Product details (English)","textarea"],["detailsBn","Product details (Bangla)","textarea"],["material","Material (English)","textarea"],["materialBn","Material (Bangla)","textarea"],["dimensions","Size options (English)"],["dimensionsBn","Size options (Bangla)"],["finishes","Print and finishes (English)","textarea"],["finishesBn","Print and finishes (Bangla)","textarea"],["handles","Handles and closure (English)"],["handlesBn","Handles and closure (Bangla)"],["artwork","Artwork and preview (English)","textarea"],["artworkBn","Artwork and preview (Bangla)","textarea"],["useCases","Suggested uses (English)"],["useCasesBn","Suggested uses (Bangla)"],["leadTime","Lead time (English)"],["leadTimeBn","Lead time (Bangla)"],check("studio","Shopping Bag studio available"),check("visible","Show on website"),check("catalogHidden","Hide from product lists")]],
    ["site","Homepage and catalog",[["headline","Banner headline"],["intro","Banner description"],["catalogTitle","Catalog heading"],["catalogIntro","Catalog introduction"],["headlineBn","Banner headline (Bangla)"],["introBn","Banner description (Bangla)"],["catalogTitleBn","Catalog heading (Bangla)"],["catalogIntroBn","Catalog introduction (Bangla)"],ref("heroProduct","Use a product image for the hero","products"),check("showBuiltInSlides","Show Design Studio and discovery slides"),check("showCustomizationShowcase","Show the customization carousel"),number("customizationSlideSeconds","Customization carousel interval in seconds (3–60)")]],
    ["productPricing","Product estimates and fixed purchase",[ref("id","Product type","products"),number("minimum","Minimum quantity"),number("quantityStep","Quantity increment for fixed purchase"),amount("unitPrice","Unit price (BDT)"),amount("setup","Setup fee (BDT)"),check("fixed","Use a fixed selling price and optional add-ons"),check("fixedQuantity","Sell only at the specified quantity"),check("enabled","Enable online estimates or purchases")]],
    ["contact","Direct contact and default enquiry",[["whatsapp","WhatsApp (+880…)"],["phone","Direct call (+880…)"],["facebook","Facebook page","url"],["instagram","Instagram profile","url"],["email","Email","email"],["address","Business address"],["message","Default enquiry message"]]]
  ],
  staff:[
    ["profile","Edit profile",[["name","Display name"]]],["password","Change password",[["oldPassword","Current password","password"],["newPassword","New password","password"]]],
    ["staff","Add staff or assign role",[["name","Display name"],["email","Email","email"],option("role","Role",["admin","orders","inventory","finance","marketing"]),["password","Initial or replacement password","password"]],true],
    ["integrations","Save provider credentials",[option("kind","Integration",["payment","courier"]),["provider","Provider"],["secret","Credentials","password"]]]
  ]
};

export const columns = {
  articles:[["title","Title"],["slug","URL slug"],["published","Published"]],
  customRequests:[["customer","Customer"],["email","Email"],["product","Product"],["quantity","Quantity"],["brief","Requirements"],["status","Status"]],
  orders:[["customer","Customer"],["email","Email"],["product","Product"],["total","Total"],["fulfillment","Fulfillment"],["payment","Payment"],["tracking","Tracking"]],
  stock:[["sku","SKU"],["location","Location"],["onHand","On hand"],["reserved","Reserved"],["available","Available"],["threshold","Alert threshold"]],
  suppliers:[["name","Supplier"],["email","Email"],["phone","Phone"]],
  movements:[["date","Date"],["sku","SKU"],["location","Location"],["onHand","On hand change"],["reserved","Reserved change"],["reason","Reason"],["actor","Changed by"]],
  purchases:[["reference","PO"],["name","Supplier"],["sku","SKU"],["quantity","Ordered"],["received","Received"],["due","Outstanding"]],
  buyers:[["name","Company"],["email","Email"],["status","Status"]],
  priceList:[["name","Item"],["sku","SKU"],["minimum","Minimum"],["price","Unit price"]],
  quotes:[["customer","Customer"],["product","Product"],["subtotal","Subtotal"],["status","Status"],["order","Order"]],
  banners:[["title","Banner"],["code","Linked code"],["start","Starts"],["end","Ends"],["enabled","Published"]],
  discounts:[["code","Code"],["kind","Type"],["value","Value"],["limit","Limit"],["enabled","Active"]],
  shipping:[["name","Method"],["charge","Charge"],["free","Free delivery"],["enabled","Enabled"]],
  methods:[["name","Method"],["receiving","Receiving details"],["instructions","Instructions"],["enabled","Enabled"]],
  staff:[["name","Name"],["email","Email"],["role","Role"]],
  integrations:[["kind","Integration"],["provider","Provider"],["updated","Saved"],["verified","Verified"]],
  audit:[["date","Date"],["actor","Actor"],["action","Action"],["subject","Record"]],
  products:[["name","Product"],["description","Description"],["studio","Customizable"]]
};

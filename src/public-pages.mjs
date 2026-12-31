import { translate } from "../public/language.js";
import { catalogVisual, portfolioPhotoPath } from "../public/catalog-content.js";

export function publicPhotoAlbums(data){
  return (data.portfolio||[]).filter(album=>album.published).map(album=>({
    ...album,images:album.images.filter(id=>!data.photoFooterTrims?.[id])
  })).filter(album=>album.images.length);
}

export const publicPageTitles={
  "/about":"About us","/contact":"Contact us","/faq":"Frequently asked questions","/portfolio":"Portfolio"
};

export function publicPage(path,data,escape,language){
  const t=label=>escape(translate(label,language));
  const title=publicPageTitles[path]||"Page not found";
  const link=(href,label)=>`<a class="button btn btn-outline-secondary secondary" href="${href}">${t(label)}</a>`;
  let body;
  switch(path){
    case "/about":
      body=`<p>${t("Print X Packaging makes custom shopping bags and printed boxes for apparel, food, fragrance and retail brands.")}</p>
        <p>${t("Tell us what you’re packing, the size and how many you need. We’ll help you choose a style and confirm the order details.")}</p>
        <div class="actions">${link("/catalog","Explore packaging")}${link("/contact","Contact us")}</div>`;
      break;
    case "/contact":
      body=`<p>${t("Tell us what you need to pack, the size and quantity. If you have artwork, share it too.")}</p>
        ${data.contact.address?`<p>${escape(data.contact.address)}</p>`:""}
        <div class="actions"><button type="button" data-page-contact>${t("Choose how to contact us")}</button></div>`;
      break;
    case "/faq":
      body=`<dl class="faq-cards"><div><dt>${t("How do I start a custom order?")}</dt><dd>${t("Pick a product and open it in the Design Studio. You can also send us your size, quantity and artwork.")}</dd></div>
        <div><dt>${t("Where can I see a price?")}</dt><dd>${t("Check the Design Studio for an estimate. If you need a quote, send us your order details.")}</dd></div>
        <div><dt>${t("Can I preview my artwork?")}</dt><dd>${t("Upload your artwork in the Shopping Bag Studio and rotate the bag to check how it looks.")}</dd></div></dl>
        <div class="actions">${link("/studio","Open Design Studio")}${link("/contact","Ask a question")}</div>`;
      break;
    case "/portfolio":{
      const galleries=publicPhotoAlbums(data);
      body=`<p>${t("See packaging we’ve made for customer brands.")}</p><div class="product-grid">${galleries.map(post=>{
        const product=data.products.find(item=>item.id===post.product&&item.visible!==false);
        return `<article class="product-tile">${catalogVisual(portfolioPhotoPath(post.images[0],data.photoFooterTrims),post.name,"catalog-photo",'loading="lazy" decoding="async"')}
          <div class="product-copy"><h2>${escape(post.name)}</h2>${post.description?`<p>${escape(post.description)}</p>`:""}
          ${product?`<div class="actions">${link("/products/"+encodeURIComponent(product.id),"View product")}</div>`:""}</div></article>`;
      }).join("")}</div>`;
      break;
    }
    default:
      body=`<p>${t("Check the address or browse our current products.")}</p><div class="actions">${link("/shop","Browse products")}${link("/","Back to homepage")}</div>`;
  }
  return `<section class="information-page"><h1>${t(title)}</h1>${body}</section>`;
}

const policySlugs=new Set(["privacy-policy","terms-and-conditions","shipping-policy","return-and-refund-policy","custom-order-policy"]);

export const policyLinks=data=>(data.articles||[])
  .filter(item=>item.published&&policySlugs.has(item.slug))
  .map(({slug,title})=>({href:"/"+slug,title}));

export function editorialPage(path,data,escape){
  const published=(data.articles||[]).filter(item=>item.published);
  if(path==="/blog"){
    return {title:"Blog",markup:`<section class="information-page"><h1>Blog</h1><div class="product-grid">
      ${published.filter(item=>!policySlugs.has(item.slug)).map(article=>`<article class="product-tile"><div class="product-copy">
      <h2><a href="/blog/${encodeURIComponent(article.slug)}">${escape(article.title)}</a></h2>
      <p>${escape(article.body.split("\n\n")[0])}</p></div></article>`).join("")}</div></section>`};
  }
  const slug=path.match(/^\/blog\/([a-z0-9-]+)$/)?.[1]||path.slice(1);
  const policy=policySlugs.has(slug);
  if(!policy&&!path.startsWith("/blog/"))return null;
  const article=published.find(item=>item.slug===slug);
  if(!article)return null;
  const title=escape(article.title);
  return {title:article.title,englishOnly:true,description:article.body.split(/\n\n+/)[0].slice(0,160),markup:`<article class="information-page" lang="en"><h1>${title}</h1>
    ${article.body.split(/\n\n+/).map(paragraph=>`<p>${escape(paragraph)}</p>`).join("")}</article>`};
}

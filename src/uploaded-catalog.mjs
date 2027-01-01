const newBox = (id,name,category,description,style,dimensions,papers,previewColor,options={}) => ({
  id,name,category,description,visible:true,studio:false,
  packaging:{notes:"Confirm construction and production charges with staff.",variants:[{
    id:style,name,style,dimensions,papers,previewColor,cutSheet:null,cavities:0,rates:null,...options
  }]}
});

export const uploadedProducts = [
  newBox("corrugated-box","Corrugated Box","Corrugated Packaging","Custom printed corrugated boxes for packing and presentation.","hinged",[11,8,3],["kraft","duplex","swedish"],"#d0af83"),
  newBox("rigid-board-box","Rigid Board Box","Rigid Board Packaging","Rigid presentation boxes for sets and retail packaging.","two-part",[10,7,3],["rigid"],"#cd9dad"),
  newBox("chocolate-box","Chocolate Box","Food Packaging","Presentation boxes for chocolate assortments.","two-part",[9,6,2],["swedish","rigid"],"#f5efe4",{name:"2 part",cavities:6,insertColumns:3}),
  newBox("soap-box","Soap Box","Personal Care Packaging","Custom printed packaging for soap bars and sets.","carton",[5,2.75,1.4],["swedish","duplex","kraft"],"#c9b18b")
];

export const uploadedAlbums = [
  ["shopping-bag","Shopping bag","bbp",17,1],
  ["corrugated-box","Corrugated box","pbox",7,2],
  ["rigid-board-box","Rigid board box","rigid",13,1],
  ["panjabi-box","Panjabi box","panjabi",3,1],
  ["sharee-combo-box","Saree box","saree",5,4],
  ["chocolate-box","Chocolate box","chocolate",2,2],
  ["attor-perfume-combo","Perfume box","perfume",11,7],
  ["soap-box","Soap box","soap",8,8]
];


export const photoPreviewColors = {
  "panjabi-box": {"swedish-two-part":"#d79bb5"},
  "sharee-combo-box": {"corrugated-two-part":"#d6a373"},
  "attor-perfume-combo": {"rigid-1-30":"#262b31","rigid-1-50":"#262b31","rigid-3-10":"#262b31","rigid-2-30":"#262b31","rigid-2-50":"#262b31"}
};

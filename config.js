/* Configuración de la DEMO El Kiosko Sabor a Merengue.
   Pegue aquí la URL /exec de su aplicación web de Google Apps Script. */
window.KIOSKO_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbzgXr3j01Qv7bX7QNpYATrY7JiFKYDsVhyK25ZRhMqoNPCHM-ncRQRRvQPZZGyUXddO/exec',
  SITIO: 'https://enlaweb-previews.github.io/kiosko-merengue/',
  NEGOCIO: 'El Kiosko Sabor a Merengue',
  DIRECCION: 'Carrera 23 # 18-06, Yopal, Casanare',
  GOOGLE_REVIEW_URL: 'https://search.google.com/local/writereview?placeid=ChIJ6yAlOwATa44REJY0jWlbII4',
  PRODUCTOS_BASE: [
    { id: 'merengon-combinado', nombre: 'Combinado', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de guanábana, durazno y fresa.', ingredientesBase: ['Guanábana','Durazno','Fresa'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-combinado.jpg', origen: 'REAL' },
    { id: 'merengon-frutos-rojos', nombre: 'Frutos Rojos', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de fresa, mora y agraz.', ingredientesBase: ['Fresa','Mora','Agraz'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-frutos-rojos.jpg', origen: 'REAL' },
    { id: 'merengon-nutella', nombre: 'Nutella', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de nutella y fresa.', ingredientesBase: ['Nutella','Fresa'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-nutella.jpg', origen: 'REAL' },
    { id: 'merengon-tropical', nombre: 'Tropical', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de kiwi, fresa y mango.', ingredientesBase: ['Kiwi','Fresa','Mango'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-tropical.jpg', origen: 'REAL' },
    { id: 'merengon-maracuya', nombre: 'Maracuyá', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de mango, maracuyá y chocolate.', ingredientesBase: ['Mango','Maracuyá','Chocolate'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-maracuya.jpg', origen: 'REAL' },
    { id: 'merengon-cafe', nombre: 'Café', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de nuestra crema casera de café, almendra, maní y nutella.', ingredientesBase: ['Crema casera de café','Almendra','Maní','Nutella'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-cafe.jpg', origen: 'REAL' },
    { id: 'merengon-guanabana-cereza', nombre: 'Guanábana Cereza', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de guanábana y cereza.', ingredientesBase: ['Guanábana','Cereza'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-guanabana-cereza.jpg', origen: 'REAL' },
    { id: 'merengon-chocobanano', nombre: 'Chocobanano', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de banano y trozos de chocolate.', ingredientesBase: ['Banano','Trozos de chocolate'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-chocobanano.jpg', origen: 'REAL' },
    { id: 'merengon-frutos-amarillos', nombre: 'Frutos Amarillos', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de durazno, mango y uchuva.', ingredientesBase: ['Durazno','Mango','Uchuva'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-frutos-amarillos.jpg', origen: 'REAL' },
    { id: 'merengon-oreo', nombre: 'Oreo', categoria: 'Merengones y Merengadas', precio: 15000, descripcion: 'Disfruta del merengue con la combinación de oreo, banano y fresa.', ingredientesBase: ['Oreo','Banano','Fresa'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-oreo.jpg', origen: 'REAL' },
    { id: 'merengon-cocolimon', nombre: 'Cocolimón', categoria: 'Merengones y Merengadas', precio: 17000, descripcion: 'Disfruta del merengue con la combinación de trozos de coco y crema sabor a limón.', ingredientesBase: ['Trozos de coco','Crema sabor a limón'], presentaciones: ['Merengón','Merengada'], sabores: [], imagen: 'img/merengon-cocolimon.jpg', origen: 'REAL' },

    { id: 'torta-mantecada-completa', nombre: 'Mantecada completa', categoria: 'Tortas', precio: 25000, descripcion: 'Mantecada casera completa horneada con receta tradicional.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/torta-mantecada-completa.jpg', origen: 'REAL' },
    { id: 'torta-mantecada-porcion', nombre: 'Porción de mantecada', categoria: 'Tortas', precio: 4000, descripcion: 'Porción individual de mantecada casera recién horneada.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/torta-mantecada-porcion.jpg', origen: 'REAL' },
    { id: 'torta-chocolate', nombre: 'Porción de torta de chocolate', categoria: 'Tortas', precio: 9000, descripcion: 'Porción de torta esponjosa de chocolate con cobertura casera.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/torta-chocolate.jpg', origen: 'REAL' },
    { id: 'torta-zanahoria', nombre: 'Porción de torta de zanahoria', categoria: 'Tortas', precio: 8000, descripcion: 'Porción de torta artesanal de zanahoria con crema.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/torta-zanahoria.jpg', origen: 'REAL' },
    { id: 'torta-red-velvet', nombre: 'Porción de torta red velvet', categoria: 'Tortas', precio: 12000, descripcion: 'Porción de torta red velvet suave con cobertura de queso crema.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/torta-red-velvet.jpg', origen: 'REAL' },
    { id: 'torta-del-dia', nombre: 'Porción torta del día', categoria: 'Tortas', precio: 9000, descripcion: 'Porción de nuestra torta especial del día.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/torta-del-dia.jpg', origen: 'REAL' },

    { id: 'oblea-sencilla', nombre: 'Oblea sencilla', categoria: 'Obleas', precio: 4000, descripcion: 'Oblea crocante tradicional con arequipe y queso.', ingredientesBase: ['Arequipe','Queso'], presentaciones: [], sabores: [], imagen: 'img/oblea-sencilla.jpg', origen: 'REAL' },
    { id: 'oblea-casa', nombre: 'Oblea de la casa', categoria: 'Obleas', precio: 6000, descripcion: 'Oblea crocante especial de la casa con arequipe, crema, queso y fruta.', ingredientesBase: ['Arequipe','Crema','Queso','Fruta'], presentaciones: [], sabores: [], imagen: 'img/oblea-casa.jpg', origen: 'REAL' },

    { id: 'malteada', nombre: 'Malteada', categoria: 'Malteadas', precio: 13000, descripcion: 'Malteada cremosa servida bien fría. Sabores: Chocolate, Vainilla, Fresa, Arequipe, Oreo o Piña.', ingredientesBase: [], presentaciones: [], sabores: ['Chocolate','Vainilla','Fresa','Arequipe','Oreo','Piña'], imagen: 'img/malteadas.jpg', origen: 'REAL' },

    { id: 'fresas-crema-casa', nombre: 'Fresas con crema de la casa', categoria: 'Postres Caseros', precio: 17000, descripcion: 'Fresas frescas bañadas en nuestra crema especial de la casa.', ingredientesBase: ['Fresa','Crema de la casa'], presentaciones: [], sabores: [], imagen: 'img/fresas-crema-casa.jpg', origen: 'REAL' },
    { id: 'fresas-crema-naturales', nombre: 'Fresas con crema naturales', categoria: 'Postres Caseros', precio: 16000, descripcion: 'Fresas frescas seleccionadas con crema natural.', ingredientesBase: ['Fresa','Crema natural'], presentaciones: [], sabores: [], imagen: 'img/fresas-crema-naturales.jpg', origen: 'REAL' },
    { id: 'maracumango-helado', nombre: 'Maracumango con helado', categoria: 'Postres Caseros', precio: 17000, descripcion: 'Combinación refrescante de maracuyá y mango fresco coronada con helado.', ingredientesBase: ['Maracuyá','Mango','Helado'], presentaciones: [], sabores: [], imagen: 'img/maracumango-helado.jpg', origen: 'REAL' },
    { id: 'maracumango-granizado', nombre: 'Maracumango granizado', categoria: 'Postres Caseros', precio: 15000, descripcion: 'Granizado artesanal de maracuyá con trozos de mango fresco.', ingredientesBase: ['Maracuyá','Mango'], presentaciones: [], sabores: [], imagen: 'img/maracumango-granizado.jpg', origen: 'REAL' },
    { id: 'brownie-helado', nombre: 'Brownie con helado', categoria: 'Postres Caseros', precio: 15000, descripcion: 'Brownie casero de chocolate tibio acompañado de bola de helado.', ingredientesBase: ['Brownie','Helado','Salsa de chocolate'], presentaciones: [], sabores: [], imagen: 'img/brownie-helado.jpg', origen: 'REAL' },
    { id: 'arroz-con-leche', nombre: 'Arroz con leche', categoria: 'Postres Caseros', precio: 7000, descripcion: 'Arroz con leche cremoso al estilo tradicional con toque de canela.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/arroz-con-leche.jpg', origen: 'REAL' },
    { id: 'leche-asada', nombre: 'Leche asada', categoria: 'Postres Caseros', precio: 8000, descripcion: 'Postre tradicional de leche asada horneada con caramelo dorado.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/leche-asada.jpg', origen: 'REAL' },
    { id: 'mosaico-gelatina', nombre: 'Mosaico de gelatina', categoria: 'Postres Caseros', precio: 8000, descripcion: 'Porción cremosa de mosaico de gelatina de colores.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/mosaico-gelatina.jpg', origen: 'REAL' },
    { id: 'postre-del-dia', nombre: 'Postre del día', categoria: 'Postres Caseros', precio: 12000, descripcion: 'Postre artesanal preparado especialmente hoy.', ingredientesBase: [], presentaciones: [], sabores: [], imagen: 'img/postre-del-dia.jpg', origen: 'REAL' }
  ],
  ADICIONALES_BASE: [
    { id: 'bola-helado', nombre: 'Bola de Helado', precio: 5000, origen: 'REAL' },
    { id: 'adic-fruta-fresca', nombre: 'Adición de fruta fresca (fresa, mango, durazno o kiwi)', precio: 3000, origen: 'EJEMPLO' },
    { id: 'adic-guanabana-rojos', nombre: 'Adición de guanábana o frutos rojos', precio: 3500, origen: 'EJEMPLO' },
    { id: 'adic-nutella', nombre: 'Salsa de Nutella', precio: 4000, origen: 'EJEMPLO' },
    { id: 'adic-oreo', nombre: 'Galleta Oreo triturada', precio: 2500, origen: 'EJEMPLO' },
    { id: 'adic-arequipe', nombre: 'Arequipe o leche condensada', precio: 2500, origen: 'EJEMPLO' },
    { id: 'adic-chocolate', nombre: 'Chispas o trozos de chocolate', precio: 2500, origen: 'EJEMPLO' },
    { id: 'adic-frutos-secos', nombre: 'Maní o almendras laminadas', precio: 3000, origen: 'EJEMPLO' },
    { id: 'adic-crema-extra', nombre: 'Crema chantilly extra', precio: 2500, origen: 'EJEMPLO' },
    { id: 'adic-cereza-coco', nombre: 'Cereza en almíbar o coco rallado', precio: 2500, origen: 'EJEMPLO' }
  ]
};

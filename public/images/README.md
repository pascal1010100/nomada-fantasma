# Imágenes para las Rutas Mágicas

Para que las imágenes de las rutas se muestren correctamente, sigue estos pasos:

1. Coloca las imágenes en esta carpeta (`/public/images/rutas/`)
2. Asegúrate de que los nombres de archivo coincidan con los especificados en `mocks/routes.ts`

## Imágenes requeridas:

- atitlan.jpg
- amazonas.jpg
- grecia.jpg

## Especificaciones técnicas:

- Formato: JPG o WebP
- Tamaño recomendado: 800x600px (relación 4:3)
- Peso máximo: 300KB por imagen
- Nombres en minúsculas, sin espacios ni caracteres especiales

## Cómo agregar una nueva imagen:

1. Guarda la imagen en formato JPG o WebP
2. Redimensiona a 800x600px manteniendo la proporción
3. Optimiza la imagen para web (puedes usar herramientas como TinyPNG)
4. Sube el archivo a esta carpeta
5. Actualiza la referencia en `mocks/routes.ts` con la ruta correcta

## Ejemplo de estructura:

```
/public
  /images
    /rutas
      atitlan.jpg
      amazonas.jpg
      grecia.jpg
```

## Auditoría editorial y rendimiento

- Las portadas deben corresponder al destino real; no sustituir una foto faltante por la de otro pueblo.
- Verificar origen, licencia, ubicación, resolución y encuadre antes de publicar una fotografía nueva.
- San Pedro: pendiente de portada específica verificada. Santa Cruz: revisar ambas variantes existentes antes de elegir.
- Atitlán, Antigua, Cobán y Santiago: revisar peso de originales; servir tamaños responsive con next/image. No eliminar originales sin comprobar referencias.
- Las ilustraciones SVG de destinos no son fotografías; conservarlas como recursos gráficos o placeholders.
- Revisar recortes en móvil y escritorio y mantener contraste suficiente para texto superpuesto.

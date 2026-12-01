const f = require("./src/news/newsFetcher");

console.log("IMAGE TEST:", f.getMedia({
  enclosure: {
    url: "https://example.com/photo.jpg",
    type: "image/jpeg"
  }
}));

console.log("VIDEO TEST:", f.getMedia({
  enclosure: {
    url: "https://example.com/video.mp4",
    type: "video/mp4"
  }
}));

console.log("VIDEO URL VALID:", f.validUrl("https://example.com/video.mp4"));

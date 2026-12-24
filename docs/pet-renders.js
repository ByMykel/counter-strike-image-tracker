const base = "https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main/static/pets/";
const pets = [
    "chick_yellow.png",
    "chicken_catalan_black.png",
    "chicken_catalan_black_white_head.png",
    "chicken_catalan_black_with_red_head.png",
    "chicken_catalan_blue.png",
    "chicken_catalan_dark_orange.png",
    "chicken_catalan_grey.png",
    "chicken_catalan_light_blue_and_red.png",
    "chicken_catalan_orange_blue_neck.png",
    "chicken_catalan_tan.png",
    "chicken_catalan_white.png",
    "chicken_catalan_yellow_and_red.png",
    "chicken_catalan_yellow_red_gradient.png",
    "chicken_catalana_blue_and_light_orange.png",
    "chicken_polish_black_with_white_head.png",
    "chicken_polish_blue.png",
    "chicken_polish_blue_yellow.png",
    "chicken_polish_brown.png",
    "chicken_polish_brown_with_black_wing_tips.png",
    "chicken_polish_green.png",
    "chicken_polish_green_with_red_head.png",
    "chicken_polish_orange_white_blue.png",
    "chicken_polish_orange_with_black_stripes.png",
    "chicken_polish_pink.png",
    "chicken_polish_white_black_head_color.png",
    "chicken_polish_white_with_black_wing_tips.png",
    "chicken_silkie_aqua_with_yellow.png",
    "chicken_silkie_blue_with_red_beard.png",
    "chicken_silkie_leopard.png",
    "chicken_silkie_orange.png",
    "chicken_silkie_purple.png",
    "chicken_silkie_red.png",
    "chicken_silkie_red_beetle.png",
    "chicken_silkie_splash.png",
    "chicken_silkie_white.png",
];
document.getElementById("pets").innerHTML = pets
    .map(
        f =>
            `<a href="${base + f}" target="_blank" rel="noopener"><img loading="lazy" alt="" src="${base + f}">${f}</a>`,
    )
    .join("");

module.exports = {
  name: "avatar",
  description: "Muestra el avatar de un usuario.",
  options: [
    { name: "usuario", description: "Usuario", type: 6, required: false },
  ],
  async execute(ctx) {
    const user = ctx.getUserOption("usuario") || ctx.user;
    return ctx.reply({ content: user.displayAvatarURL({ size: 1024 }) });
  },
};

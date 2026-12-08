// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "Тарифы",
  description: "Бесплатный тариф, тариф «Студент» и пилот для школ и вузов.",
};

export default function Layout({ children }) {
  return children;
}

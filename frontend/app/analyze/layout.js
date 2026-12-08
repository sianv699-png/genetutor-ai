// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "Лаборатория",
  description: "Анализ ДНК: поиск мутаций, оценка нейросетью и объяснение от ИИ.",
};

export default function Layout({ children }) {
  return children;
}

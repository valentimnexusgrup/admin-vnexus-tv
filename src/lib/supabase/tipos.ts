export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      aparelhos: {
        Row: {
          assistindo_agora: boolean
          ativo: boolean
          criado_em: string
          device_id: string
          id: string
          modelo: string | null
          nome: string
          plataforma: string
          push_token: string | null
          ultimo_acesso: string
          usuario_id: string
          versao_app: string | null
        }
        ComputedFields: never
        Insert: {
          assistindo_agora?: boolean
          ativo?: boolean
          criado_em?: string
          device_id: string
          id?: string
          modelo?: string | null
          nome?: string
          plataforma?: string
          push_token?: string | null
          ultimo_acesso?: string
          usuario_id: string
          versao_app?: string | null
        }
        Update: {
          assistindo_agora?: boolean
          ativo?: boolean
          criado_em?: string
          device_id?: string
          id?: string
          modelo?: string | null
          nome?: string
          plataforma?: string
          push_token?: string | null
          ultimo_acesso?: string
          usuario_id?: string
          versao_app?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aparelhos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aparelhos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos: {
        Row: {
          criado_em: string
          enviar_push: boolean
          fim: string | null
          id: string
          inicio: string
          mensagem: string
          publico: string
          tipo: string
          titulo: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          enviar_push?: boolean
          fim?: string | null
          id?: string
          inicio?: string
          mensagem: string
          publico?: string
          tipo?: string
          titulo: string
          usuario_id?: string | null
        }
        Update: {
          criado_em?: string
          enviar_push?: boolean
          fim?: string | null
          id?: string
          inicio?: string
          mensagem?: string
          publico?: string
          tipo?: string
          titulo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avisos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avisos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      config_app: {
        Row: {
          atualizado_em: string
          chave: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          valor?: string
        }
        Update: {
          atualizado_em?: string
          chave?: string
          valor?: string
        }
        Relationships: []
      }
      downloads_app: {
        Row: {
          baixado_em: string
          id: number
          plataforma: string
          versao: string | null
        }
        ComputedFields: never
        Insert: {
          baixado_em?: string
          id?: never
          plataforma: string
          versao?: string | null
        }
        Update: {
          baixado_em?: string
          id?: never
          plataforma?: string
          versao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "downloads_app_plataforma_fkey"
            columns: ["plataforma"]
            isOneToOne: false
            referencedRelation: "plataformas_app"
            referencedColumns: ["plataforma"]
          },
        ]
      }
      exclusoes: {
        Row: {
          excluido_em: string
          excluido_por: string | null
          id: string
          nome: string
          pagamentos_apagados: boolean
          pagamentos_qtd: number
          pagamentos_valor: number
          usuario: string
        }
        ComputedFields: never
        Insert: {
          excluido_em?: string
          excluido_por?: string | null
          id?: string
          nome?: string
          pagamentos_apagados: boolean
          pagamentos_qtd?: number
          pagamentos_valor?: number
          usuario: string
        }
        Update: {
          excluido_em?: string
          excluido_por?: string | null
          id?: string
          nome?: string
          pagamentos_apagados?: boolean
          pagamentos_qtd?: number
          pagamentos_valor?: number
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "exclusoes_excluido_por_fkey"
            columns: ["excluido_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exclusoes_excluido_por_fkey"
            columns: ["excluido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      falhas_reproducao: {
        Row: {
          aparelho_id: string | null
          atualizado_em: string
          build_app: number | null
          categoria: string
          causa_provavel: string | null
          codec_audio: string | null
          codec_video: string | null
          codigo: string
          conteudo_id: string | null
          criado_em: string
          detalhe: string | null
          dia: string
          extensao: string | null
          id: string
          modelo_aparelho: string | null
          ocorrido_em: string
          perfil_id: string
          plataforma: string | null
          repeticoes: number
          tempo_parado_ms: number | null
          tentativas: number | null
          tipo_conteudo: string | null
          titulo: string | null
          travamentos: number | null
          versao_android: string | null
          versao_app: string | null
        }
        ComputedFields: never
        Insert: {
          aparelho_id?: string | null
          atualizado_em?: string
          build_app?: number | null
          categoria: string
          causa_provavel?: string | null
          codec_audio?: string | null
          codec_video?: string | null
          codigo: string
          conteudo_id?: string | null
          criado_em?: string
          detalhe?: string | null
          dia: string
          extensao?: string | null
          id?: string
          modelo_aparelho?: string | null
          ocorrido_em: string
          perfil_id: string
          plataforma?: string | null
          repeticoes?: number
          tempo_parado_ms?: number | null
          tentativas?: number | null
          tipo_conteudo?: string | null
          titulo?: string | null
          travamentos?: number | null
          versao_android?: string | null
          versao_app?: string | null
        }
        Update: {
          aparelho_id?: string | null
          atualizado_em?: string
          build_app?: number | null
          categoria?: string
          causa_provavel?: string | null
          codec_audio?: string | null
          codec_video?: string | null
          codigo?: string
          conteudo_id?: string | null
          criado_em?: string
          detalhe?: string | null
          dia?: string
          extensao?: string | null
          id?: string
          modelo_aparelho?: string | null
          ocorrido_em?: string
          perfil_id?: string
          plataforma?: string | null
          repeticoes?: number
          tempo_parado_ms?: number | null
          tentativas?: number | null
          tipo_conteudo?: string | null
          titulo?: string | null
          travamentos?: number | null
          versao_android?: string | null
          versao_app?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "falhas_reproducao_aparelho_id_fkey"
            columns: ["aparelho_id"]
            isOneToOne: false
            referencedRelation: "aparelhos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "falhas_reproducao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "falhas_reproducao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      favoritos: {
        Row: {
          conteudo: string
          criado_em: string
          lista_id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          conteudo: string
          criado_em?: string
          lista_id: string
          tipo: string
          usuario_id: string
        }
        Update: {
          conteudo?: string
          criado_em?: string
          lista_id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favoritos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      formas_instalacao: {
        Row: {
          ativo: boolean
          atualizado_em: string
          id: string
          imagem: string | null
          ordem: number
          plataforma: string
          rotulo: string
          tipo: string
          tutorial: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          id?: string
          imagem?: string | null
          ordem?: number
          plataforma: string
          rotulo: string
          tipo: string
          tutorial?: string
          url?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          id?: string
          imagem?: string | null
          ordem?: number
          plataforma?: string
          rotulo?: string
          tipo?: string
          tutorial?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formas_instalacao_plataforma_fkey"
            columns: ["plataforma"]
            isOneToOne: false
            referencedRelation: "plataformas_app"
            referencedColumns: ["plataforma"]
          },
        ]
      }
      listas: {
        Row: {
          ativo: boolean
          atualizado_em: string
          cifra_versao: number | null
          credenciais_cifradas: string | null
          epg_url: string | null
          id: string
          login: string | null
          nome: string
          origem: string
          senha: string | null
          tipo: string
          url_servidor: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          cifra_versao?: number | null
          credenciais_cifradas?: string | null
          epg_url?: string | null
          id?: string
          login?: string | null
          nome: string
          origem?: string
          senha?: string | null
          tipo: string
          url_servidor?: string | null
          usuario_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          cifra_versao?: number | null
          credenciais_cifradas?: string | null
          epg_url?: string | null
          id?: string
          login?: string | null
          nome?: string
          origem?: string
          senha?: string | null
          tipo?: string
          url_servidor?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      listas_gravacoes: {
        Row: {
          acao: string
          criado_em: string
          id: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          criado_em?: string
          id?: never
          usuario_id: string
        }
        Update: {
          acao?: string
          criado_em?: string
          id?: never
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listas_gravacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listas_gravacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      medicoes_conexao: {
        Row: {
          aparelho_id: string | null
          download_mbps: number
          falhas_requisicao: number
          id: string
          jitter_ms: number
          latencia_carga_ms: number | null
          latencia_ms: number
          medido_em: string
          origem: string
          perfil_id: string
          plataforma: string | null
          recebido_em: string
          requisicoes: number | null
          resultado: string
          tipo_rede: string | null
          upload_mbps: number
          versao_app: string | null
        }
        ComputedFields: never
        Insert: {
          aparelho_id?: string | null
          download_mbps: number
          falhas_requisicao: number
          id?: string
          jitter_ms: number
          latencia_carga_ms?: number | null
          latencia_ms: number
          medido_em: string
          origem?: string
          perfil_id: string
          plataforma?: string | null
          recebido_em?: string
          requisicoes?: number | null
          resultado: string
          tipo_rede?: string | null
          upload_mbps: number
          versao_app?: string | null
        }
        Update: {
          aparelho_id?: string | null
          download_mbps?: number
          falhas_requisicao?: number
          id?: string
          jitter_ms?: number
          latencia_carga_ms?: number | null
          latencia_ms?: number
          medido_em?: string
          origem?: string
          perfil_id?: string
          plataforma?: string | null
          recebido_em?: string
          requisicoes?: number | null
          resultado?: string
          tipo_rede?: string | null
          upload_mbps?: number
          versao_app?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medicoes_conexao_aparelho_id_fkey"
            columns: ["aparelho_id"]
            isOneToOne: false
            referencedRelation: "aparelhos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medicoes_conexao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medicoes_conexao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalidades: {
        Row: {
          atualizado_em: string
          plano_id: string | null
          tolerancia_dias: number
          usuario_id: string
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          plano_id?: string | null
          tolerancia_dias?: number
          usuario_id: string
          vencimento?: string
        }
        Update: {
          atualizado_em?: string
          plano_id?: string | null
          tolerancia_dias?: number
          usuario_id?: string
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensalidades_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalidades_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalidades_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          forma: string
          id: string
          nome_snapshot: string | null
          observacoes: string | null
          pago_em: string
          periodo_ate: string | null
          plano_id: string | null
          registrado_por: string | null
          usuario_id: string | null
          usuario_snapshot: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          forma?: string
          id?: string
          nome_snapshot?: string | null
          observacoes?: string | null
          pago_em?: string
          periodo_ate?: string | null
          plano_id?: string | null
          registrado_por?: string | null
          usuario_id?: string | null
          usuario_snapshot?: string | null
          valor?: number
        }
        Update: {
          forma?: string
          id?: string
          nome_snapshot?: string | null
          observacoes?: string | null
          pago_em?: string
          periodo_ate?: string | null
          plano_id?: string | null
          registrado_por?: string | null
          usuario_id?: string | null
          usuario_snapshot?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_remocao_lista: {
        Row: {
          criado_em: string
          id: string
          lista_id: string
          plataforma: string | null
          resolvido_em: string | null
          resolvido_por: string | null
          usuario_id: string
          versao_app: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          lista_id: string
          plataforma?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          usuario_id: string
          versao_app?: string | null
        }
        Update: {
          criado_em?: string
          id?: string
          lista_id?: string
          plataforma?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          usuario_id?: string
          versao_app?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_remocao_lista_lista_id_fkey"
            columns: ["lista_id"]
            isOneToOne: false
            referencedRelation: "listas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_remocao_lista_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_remocao_lista_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_remocao_lista_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_remocao_lista_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_teste_conexao: {
        Row: {
          criado_em: string
          id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id: string
          perfil_id: string
        }
        Update: {
          criado_em?: string
          id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_teste_conexao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_teste_conexao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          criado_em: string
          id: string
          motivo_bloqueio: string | null
          nome: string
          observacoes: string | null
          papel: string
          status: string
          usuario: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          criado_em?: string
          id: string
          motivo_bloqueio?: string | null
          nome?: string
          observacoes?: string | null
          papel?: string
          status?: string
          usuario: string
          whatsapp?: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          criado_em?: string
          id?: string
          motivo_bloqueio?: string | null
          nome?: string
          observacoes?: string | null
          papel?: string
          status?: string
          usuario?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfis_aprovado_por_fkey"
            columns: ["aprovado_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_aprovado_por_fkey"
            columns: ["aprovado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      planos: {
        Row: {
          ativo: boolean
          criado_em: string
          dias: number
          id: string
          nome: string
          preco: number
          telas_simultaneas: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          dias?: number
          id?: string
          nome: string
          preco?: number
          telas_simultaneas?: number
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          dias?: number
          id?: string
          nome?: string
          preco?: number
          telas_simultaneas?: number
        }
        Relationships: []
      }
      plataformas_app: {
        Row: {
          ativo: boolean
          atualizado_em: string
          forma_principal: string
          nome: string
          ordem: number
          plataforma: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          forma_principal?: string
          nome: string
          ordem?: number
          plataforma: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          forma_principal?: string
          nome?: string
          ordem?: number
          plataforma?: string
        }
        Relationships: []
      }
      progresso: {
        Row: {
          atualizado_em: string
          concluido: boolean
          conteudo: string
          duracao_ms: number
          lista_id: string
          posicao_ms: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          concluido?: boolean
          conteudo: string
          duracao_ms?: number
          lista_id: string
          posicao_ms?: number
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          concluido?: boolean
          conteudo?: string
          duracao_ms?: number
          lista_id?: string
          posicao_ms?: number
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "progresso_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progresso_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      site_aparelhos: {
        Row: {
          atualizado_em: string
          aviso: string | null
          capitulos: NonNullable<Json>
          chave: string
          nome: string
          passos: NonNullable<Json>
          subtitulo: string
          video_youtube: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          aviso?: string | null
          capitulos?: NonNullable<Json>
          chave: string
          nome: string
          passos?: NonNullable<Json>
          subtitulo?: string
          video_youtube?: string | null
        }
        Update: {
          atualizado_em?: string
          aviso?: string | null
          capitulos?: NonNullable<Json>
          chave?: string
          nome?: string
          passos?: NonNullable<Json>
          subtitulo?: string
          video_youtube?: string | null
        }
        Relationships: []
      }
      site_conteudo: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          downloader_codigo: string | null
          id: number
          privacidade: string
          privacidade_atualizado_em: string
          privacidade_rascunho: string | null
          termos: string
          termos_atualizado_em: string
          termos_rascunho: string | null
          textos: NonNullable<Json>
          whatsapp_mensagem: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          downloader_codigo?: string | null
          id?: number
          privacidade?: string
          privacidade_atualizado_em?: string
          privacidade_rascunho?: string | null
          termos?: string
          termos_atualizado_em?: string
          termos_rascunho?: string | null
          textos: NonNullable<Json>
          whatsapp_mensagem?: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          downloader_codigo?: string | null
          id?: number
          privacidade?: string
          privacidade_atualizado_em?: string
          privacidade_rascunho?: string | null
          termos?: string
          termos_atualizado_em?: string
          termos_rascunho?: string | null
          textos?: NonNullable<Json>
          whatsapp_mensagem?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_conteudo_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_conteudo_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      site_faq: {
        Row: {
          ativo: boolean
          atualizado_em: string
          id: string
          ordem: number
          pergunta: string
          resposta: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          id?: string
          ordem?: number
          pergunta: string
          resposta: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          id?: string
          ordem?: number
          pergunta?: string
          resposta?: string
        }
        Relationships: []
      }
      sugestoes: {
        Row: {
          aparelho_id: string | null
          criado_em: string
          id: string
          lida_em: string | null
          lida_por: string | null
          perfil_id: string
          plataforma: string | null
          texto: string
          versao_app: string | null
        }
        ComputedFields: never
        Insert: {
          aparelho_id?: string | null
          criado_em?: string
          id?: string
          lida_em?: string | null
          lida_por?: string | null
          perfil_id: string
          plataforma?: string | null
          texto: string
          versao_app?: string | null
        }
        Update: {
          aparelho_id?: string | null
          criado_em?: string
          id?: string
          lida_em?: string | null
          lida_por?: string | null
          perfil_id?: string
          plataforma?: string | null
          texto?: string
          versao_app?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sugestoes_aparelho_id_fkey"
            columns: ["aparelho_id"]
            isOneToOne: false
            referencedRelation: "aparelhos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      versoes_app: {
        Row: {
          arquivo_chave: string | null
          arquivo_removido_em: string | null
          assinatura_atualizacao: string | null
          assinatura_sha256: string | null
          chave_id: string | null
          codigo_build: number
          criado_em: string
          criado_por: string | null
          id: string
          min_sdk: number | null
          notas: string
          obrigatoria: boolean
          pacote: string | null
          plataforma: string
          publicada_em: string | null
          publicado_por: string | null
          sha256: string | null
          status: string
          tamanho: number | null
          versao: string
        }
        ComputedFields: never
        Insert: {
          arquivo_chave?: string | null
          arquivo_removido_em?: string | null
          assinatura_atualizacao?: string | null
          assinatura_sha256?: string | null
          chave_id?: string | null
          codigo_build: number
          criado_em?: string
          criado_por?: string | null
          id?: string
          min_sdk?: number | null
          notas?: string
          obrigatoria?: boolean
          pacote?: string | null
          plataforma: string
          publicada_em?: string | null
          publicado_por?: string | null
          sha256?: string | null
          status?: string
          tamanho?: number | null
          versao: string
        }
        Update: {
          arquivo_chave?: string | null
          arquivo_removido_em?: string | null
          assinatura_atualizacao?: string | null
          assinatura_sha256?: string | null
          chave_id?: string | null
          codigo_build?: number
          criado_em?: string
          criado_por?: string | null
          id?: string
          min_sdk?: number | null
          notas?: string
          obrigatoria?: boolean
          pacote?: string | null
          plataforma?: string
          publicada_em?: string | null
          publicado_por?: string | null
          sha256?: string | null
          status?: string
          tamanho?: number | null
          versao?: string
        }
        Relationships: [
          {
            foreignKeyName: "versoes_app_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "versoes_app_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "versoes_app_plataforma_fkey"
            columns: ["plataforma"]
            isOneToOne: false
            referencedRelation: "plataformas_app"
            referencedColumns: ["plataforma"]
          },
          {
            foreignKeyName: "versoes_app_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "versoes_app_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      mensalidades_status: {
        Row: {
          dias_restantes: number | null
          plano_id: string | null
          plano_nome: string | null
          status: string | null
          telas_simultaneas: number | null
          tolerancia_dias: number | null
          usuario_id: string | null
          vencimento: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "mensalidades_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalidades_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "painel_usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalidades_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      painel_usuarios: {
        Row: {
          aparelhos_ativos: number | null
          aprovado_em: string | null
          criado_em: string | null
          dias_restantes: number | null
          id: string | null
          motivo_bloqueio: string | null
          nome: string | null
          papel: string | null
          plano_id: string | null
          plano_nome: string | null
          status: string | null
          status_mensalidade: string | null
          telas_simultaneas: number | null
          tem_lista_admin: boolean | null
          tolerancia_dias: number | null
          ultimo_acesso: string | null
          usuario: string | null
          vencimento: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "mensalidades_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_aparelhos_por_versao: {
        Args: Record<PropertyKey, never>
        Returns: {
          aparelhos: number
          plataforma: string
          versao_app: string
        }[]
      }
      admin_aprovar_usuario: {
        Args: {
          p_plano_id?: string
          p_tolerancia_dias?: number
          p_usuario_id: string
          p_vencimento?: string
        }
        Returns: Json
      }
      admin_arquivar_versao: { Args: { p_versao_id: string }; Returns: Json }
      admin_atualizar_lista: { Args: { p_usuario_id: string }; Returns: Json }
      admin_bloquear_usuario: {
        Args: { p_motivo?: string; p_usuario_id: string }
        Returns: Json
      }
      admin_cifrar_lista_existente: {
        Args: { p_cifra_versao: number; p_cifrado: string; p_id: string }
        Returns: boolean
      }
      admin_conexao_usuario: { Args: { p_usuario_id: string }; Returns: Json }
      admin_definir_lista: {
        Args: {
          p_cifra_versao?: number
          p_credenciais_cifradas?: string
          p_epg_url?: string
          p_login?: string
          p_nome: string
          p_senha?: string
          p_tipo: string
          p_url_servidor: string
          p_usuario_id: string
        }
        Returns: Json
      }
      admin_definir_mensalidade: {
        Args: {
          p_plano_id?: string
          p_tolerancia_dias?: number
          p_usuario_id: string
          p_vencimento?: string
        }
        Returns: Json
      }
      admin_desconectar_aparelho: {
        Args: { p_aparelho_id: string }
        Returns: Json
      }
      admin_falhas_do_usuario: {
        Args: { p_usuario_id: string }
        Returns: {
          aparelho_nome: string
          build_app: number
          categoria: string
          causa_provavel: string
          codec_audio: string
          codec_video: string
          codigo: string
          conteudo_id: string
          detalhe: string
          extensao: string
          id: string
          modelo_aparelho: string
          ocorrido_em: string
          plataforma: string
          repeticoes: number
          tempo_parado_ms: number
          tentativas: number
          tipo_conteudo: string
          titulo: string
          travamentos: number
          versao_android: string
          versao_app: string
        }[]
      }
      admin_limpar_falhas_antigas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_marcar_sugestao: {
        Args: { p_id: string; p_lida: boolean }
        Returns: undefined
      }
      admin_preparar_exclusao: {
        Args: { p_apagar_pagamentos?: boolean; p_usuario_id: string }
        Returns: Json
      }
      admin_publicar_rascunho: {
        Args: { p_documento: string }
        Returns: string
      }
      admin_publicar_versao: { Args: { p_versao_id: string }; Returns: Json }
      admin_reativar_aparelho: {
        Args: { p_aparelho_id: string }
        Returns: Json
      }
      admin_recusar_usuario: {
        Args: { p_motivo?: string; p_usuario_id: string }
        Returns: Json
      }
      admin_registrar_pagamento: {
        Args: {
          p_forma?: string
          p_observacoes?: string
          p_pago_em?: string
          p_plano_id?: string
          p_usuario_id: string
          p_valor: number
        }
        Returns: Json
      }
      admin_remover_lista: { Args: { p_usuario_id: string }; Returns: Json }
      admin_resumo_falhas: { Args: { p_dias?: number }; Returns: Json }
      admin_salvar_site_faq: { Args: { p_itens: Json }; Returns: undefined }
      app_lista_apagar: { Args: { p_usuario_id: string }; Returns: Json }
      app_lista_gravar: {
        Args: {
          p_cifra_versao: number
          p_cifrado: string
          p_nome: string
          p_se_atualizado_em?: string
          p_tipo: string
          p_usuario_id: string
        }
        Returns: Json
      }
      app_lista_pedir_remocao: {
        Args: {
          p_plataforma: string
          p_usuario_id: string
          p_versao_app: string
        }
        Returns: Json
      }
      calcular_status_mensalidade: {
        Args: {
          p_dias_aviso: number
          p_tolerancia: number
          p_vencimento: string
        }
        Returns: string
      }
      config_int: {
        Args: { p_chave: string; p_padrao: number }
        Returns: number
      }
      device_id_valido: {
        Args: { p: string; p_so_novo?: boolean }
        Returns: boolean
      }
      enviar_sugestao: {
        Args: {
          p_device_id?: string
          p_plataforma?: string
          p_texto: string
          p_versao_app?: string
        }
        Returns: Json
      }
      exigir_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
      falha_inteiro: {
        Args: { p: Json; p_max: number; p_min: number }
        Returns: number
      }
      falha_texto: { Args: { p: Json; p_limite: number }; Returns: string }
      hoje_br: { Args: Record<PropertyKey, never>; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      limpar_sugestoes: { Args: Record<PropertyKey, never>; Returns: number }
      migrar_device_id: {
        Args: { p_antigo: string; p_novo: string }
        Returns: Json
      }
      registrar_aparelho: {
        Args: {
          p_device_id: string
          p_modelo: string
          p_nome: string
          p_plataforma: string
          p_versao_app: string
        }
        Returns: Json
      }
      registrar_conexao: {
        Args: {
          p_device_id: string
          p_download_mbps: number
          p_falhas_requisicao: number
          p_jitter_ms: number
          p_latencia_carga_ms?: number
          p_latencia_ms: number
          p_medido_em: string
          p_origem?: string
          p_plataforma?: string
          p_requisicoes?: number
          p_resultado: string
          p_tipo_rede?: string
          p_upload_mbps: number
          p_versao_app?: string
        }
        Returns: Json
      }
      registrar_falha_reproducao: { Args: { dados: Json }; Returns: Json }
      remover_aparelho: { Args: { p_aparelho_id: string }; Returns: Json }
      situacao_telas: {
        Args: { p_device_id: string; p_uid: string }
        Returns: Json
      }
      usuario_disponivel: { Args: { p_usuario: string }; Returns: boolean }
      usuario_vencendo: { Args: { p_usuario_id: string }; Returns: boolean }
      verificar_acesso: { Args: { p_device_id?: string }; Returns: Json }
      versao_minima_plataforma: {
        Args: { p_plataforma: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
